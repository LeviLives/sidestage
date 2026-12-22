// Chart kit: ```chart blocks in markdown -> inline SVG charts (no libraries, nothing from the network).
// Built on charts.js beside it (window.Charts, lifted from the Day Board): niceStep, yAxis, legend, tableView, el,
// hoverTip and Tip are used as they are; this file only adds the parser and four generic chart shapes.
//
//   ```chart
//   type: bar            (bar | line | stacked | scatter)
//   title: Largest economies 2026     (optional, also x:, y:, unit:)
//
//   Country<TAB>Nominal<TAB>PPP       (TSV: header = x label + series names; or JSON {labels, series:[{name, values}]})
//   US<TAB>32.6<TAB>32.6
//   ```
//
// KitChart.parse(text) -> spec (throws Error with a plain message), KitChart.render(host, spec),
// KitChart.mountAll(root): every <pre><code class="language-chart"> in root gets a chart above it and the code is
// hidden; a bad block keeps its source in view with a red line saying what is wrong (never a blank).
// Bars turn horizontal when there are many (more than 8) or long (more than 9 characters) labels, so labels such as
// "Ukraine (est.)" or "Alphabet ★" are never clipped; long labels wrap onto a second line.
(function () {
  'use strict';
  var G = typeof window !== 'undefined' ? window : globalThis;   // jsc tests load it without a page
  var C = G.Charts;
  var TYPES = ['bar', 'line', 'stacked', 'scatter'];

  function parse(text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), spec = { type: '', title: '', x: '', y: '', unit: '' }, i = 0;
    for (; i < lines.length; i++) {
      var ln = lines[i];
      if (!ln.trim()) { i++; break; }
      var m = /^\s*(type|title|x|y|unit)\s*:\s*(.*)$/i.exec(ln);
      if (!m) throw new Error('line ' + (i + 1) + ': expected "type:", "title:", "x:", "y:" or "unit:" then a blank line, got "' + ln.slice(0, 40) + '"');
      spec[m[1].toLowerCase()] = m[2].trim();
    }
    spec.type = spec.type.toLowerCase();
    if (!spec.type) throw new Error('missing "type:" (bar, line, stacked or scatter)');
    if (TYPES.indexOf(spec.type) < 0) throw new Error('unknown type "' + spec.type + '" (bar, line, stacked or scatter)');
    var body = lines.slice(i).join('\n').replace(/^\s*\n/, '').replace(/\n\s*$/, '');   // keep a trailing tab (an empty last cell)
    if (!body.trim()) throw new Error('no data after the blank line');
    if (body.trim().charAt(0) === '{') {
      var j;
      try { j = JSON.parse(body); } catch (e) { throw new Error('the JSON does not parse: ' + e.message); }
      if (!Array.isArray(j.labels) || !Array.isArray(j.series) || !j.series.length) throw new Error('the JSON needs "labels" and a non-empty "series" list');
      spec.labels = j.labels.map(String);
      spec.series = j.series.map(function (s, k) {
        if (!s || !Array.isArray(s.values)) throw new Error('series ' + (k + 1) + ' needs a "values" list');
        if (s.values.length !== spec.labels.length) throw new Error('series "' + (s.name || k + 1) + '" has ' + s.values.length + ' values for ' + spec.labels.length + ' labels');
        return { name: String(s.name || 'Series ' + (k + 1)), values: s.values.map(num) };
      });
      if (!spec.x && j.x) spec.x = String(j.x);
    } else {
      var rows = body.split('\n').filter(function (r) { return r.trim(); }).map(function (r) { return r.split('\t'); });
      var head = rows[0];
      if (head.length < 2) throw new Error('the header row needs a tab between the x label and at least one series name');
      spec.x = spec.x || head[0].trim();
      spec.labels = [];
      spec.series = head.slice(1).map(function (n) { return { name: n.trim(), values: [] }; });
      rows.slice(1).forEach(function (r, k) {
        if (r.length !== head.length) throw new Error('data row ' + (k + 1) + ' has ' + r.length + ' cells, the header has ' + head.length + ' (cells are split by tabs)');
        spec.labels.push(r[0].trim());
        spec.series.forEach(function (s, si) { s.values.push(num(r[si + 1], k + 1)); });
      });
      if (!spec.labels.length) throw new Error('no data rows under the header');
    }
    if (spec.type === 'scatter') spec.labels.forEach(function (l, k) { if (!isFinite(parseFloat(l))) throw new Error('scatter needs numbers in the first column (row ' + (k + 1) + ': "' + l + '")'); });
    return spec;
  }
  function num(v, row) {
    if (v === null || v === undefined || String(v).trim() === '' || String(v).trim() === '–' || String(v).trim() === '-') return null;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[,$\s]/g, ''));
    if (!isFinite(n)) throw new Error('"' + String(v).trim() + '"' + (row ? ' in data row ' + row : '') + ' is not a number');
    return n;
  }

  function fmt(spec) {
    var u = spec.unit || '';
    return function (v) {
      if (v == null) return '–';
      var a = Math.abs(v), s = a >= 100 ? Math.round(v).toLocaleString() : a >= 10 ? (Math.round(v * 10) / 10).toLocaleString() : (Math.round(v * 100) / 100).toLocaleString();
      return u ? (u === '%' ? s + '%' : s + ' ' + u) : s;
    };
  }
  function fontPx(host) { var f = parseFloat(getComputedStyle(host).fontSize); return isFinite(f) && f > 0 ? f : 14; }
  function textW(s, fs) { return String(s).length * fs * 0.58; }
  // split a label into at most 2 lines that fit maxW (by words, else by characters); never drops text
  function wrap(s, maxW, fs) {
    s = String(s);
    if (textW(s, fs) <= maxW) return [s];
    var words = s.split(' '), a = '', i = 0;
    while (i < words.length && textW((a ? a + ' ' : '') + words[i], fs) <= maxW) { a = (a ? a + ' ' : '') + words[i]; i++; }
    if (!a) { var n = Math.max(1, Math.floor(maxW / (fs * 0.58))); return [s.slice(0, n), s.slice(n)]; }
    return [a, words.slice(i).join(' ')];
  }
  function label(svg, x, y, lines, anchor, fs, cls) {
    var t = C.el('text', { x: x, y: y, 'text-anchor': anchor, class: cls || 'kc-lab' }, svg);
    lines.forEach(function (l, k) { var sp = C.el('tspan', { x: x, dy: k ? fs * 1.15 : 0 }, t); sp.textContent = l; });
    return t;
  }
  function color(k) { return 'var(--kc-' + (k % 6 + 1) + ')'; }

  function render(host, spec) {
    host.textContent = '';
    var f = fmt(spec), fs = fontPx(host), n = spec.labels.length, S = spec.series;
    if (spec.title) C.h('div', 'kc-title', spec.title, host);
    if (S.length > 1 && spec.type !== 'scatter') {
      var cats = S.map(function (s, k) { return k; }), labs = S.map(function (s) { return s.name; });
      var lg = C.h('div', 'legend kc-legend', null, host);
      cats.forEach(function (k) { var sp = C.h('span', null, null, lg); var i = C.h('i', null, null, sp); i.style.background = color(k); sp.appendChild(document.createTextNode(labs[k])); });
    }
    var box = C.h('div', 'kc-box', null, host);
    var W = Math.max(300, Math.floor(box.clientWidth || host.clientWidth || 640));
    var longest = Math.max.apply(null, spec.labels.map(function (l) { return String(l).length; }));
    var horiz = (spec.type === 'bar' || spec.type === 'stacked') && (n > 8 || longest > 9);
    var svg;
    if (horiz) svg = hbars(box, spec, W, fs, f);
    else if (spec.type === 'bar' || spec.type === 'stacked') svg = vbars(box, spec, W, fs, f);
    else svg = lines(box, spec, W, fs, f);
    svg.setAttribute('data-orient', horiz ? 'horizontal' : 'vertical');
    if (spec.x || spec.y) C.h('div', 'kc-axes', [spec.x && ('x: ' + spec.x), spec.y && ('y: ' + spec.y)].filter(Boolean).join(' · '), host);
    C.tableView(host, [spec.x || 'Label'].concat(S.map(function (s) { return s.name; })),
      spec.labels.map(function (l, i) { return [l].concat(S.map(function (s) { return f(s.values[i]); })); }));
  }

  function maxOf(spec) {
    var mx = 0, mn = 0;
    spec.labels.forEach(function (l, i) {
      if (spec.type === 'stacked') { var t = 0; spec.series.forEach(function (s) { t += Math.max(0, s.values[i] || 0); }); mx = Math.max(mx, t); }
      else spec.series.forEach(function (s) { var v = s.values[i]; if (v != null) { mx = Math.max(mx, v); mn = Math.min(mn, v); } });
    });
    return { max: mx || 1, min: mn };
  }
  function tipRows(spec, i, f) {
    return spec.series.map(function (s, k) { return s.values[i] == null ? null : { color: color(k), value: f(s.values[i]), name: s.name }; }).filter(Boolean);
  }

  // horizontal bars: one row per label (grouped bars per series, or one stacked bar)
  function hbars(box, spec, W, fs, f) {
    var S = spec.series, n = spec.labels.length, stacked = spec.type === 'stacked';
    var labW = Math.min(W * 0.38, Math.max.apply(null, spec.labels.map(function (l) { return textW(l, fs); })) + 10);
    var lab = spec.labels.map(function (l) { return wrap(l, labW - 10, fs); });
    var barH = Math.max(fs + 4, 18), groupH = stacked || S.length === 1 ? barH : barH * S.length * 0.8;
    var rowH = Math.max(groupH, Math.max.apply(null, lab.map(function (x) { return x.length; })) * fs * 1.15) + 10;
    var valW = textW(f(maxOf(spec).max), fs) + 12;
    var m = { l: labW, r: valW, t: fs + 10, b: 6 }, pw = W - m.l - m.r, H = m.t + rowH * n + m.b;
    var mm = maxOf(spec), step = C.niceStep(mm.max, 4), xmax = Math.ceil(mm.max * 1.02 / step) * step;
    function x(v) { return m.l + v / xmax * pw; }
    var svg = C.el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': spec.title || 'bar chart', class: 'kc-svg' }, box);
    var g = C.el('g', { class: 'ax' }, svg);
    for (var v = 0; v <= xmax + 1e-9; v += step) {
      var xx = Math.round(x(v)) + 0.5;
      C.el('line', { x1: xx, x2: xx, y1: m.t - 4, y2: H - m.b, class: v === 0 ? 'baseline' : 'gridline' }, g);
      C.el('text', { x: xx, y: m.t - 8, 'text-anchor': 'middle' }, g).textContent = f(v);
    }
    spec.labels.forEach(function (l, i) {
      var y0 = m.t + rowH * i, cy = y0 + rowH / 2;
      var tl = label(svg, m.l - 8, cy - (lab[i].length - 1) * fs * 0.575 + fs * 0.35, lab[i], 'end', fs);
      tl.setAttribute('data-label', l);
      var row = C.el('g', { class: 'kc-row', tabindex: 0 }, svg), acc = 0, end = m.l;
      S.forEach(function (s, k) {
        var val = s.values[i];
        if (val == null) return;
        var bh = stacked || S.length === 1 ? barH : groupH / S.length, by = stacked || S.length === 1 ? cy - barH / 2 : cy - groupH / 2 + bh * k;
        var x0 = stacked ? x(acc) : x(0), x1 = stacked ? x(acc + Math.max(0, val)) : x(Math.max(0, val));
        if (stacked) acc += Math.max(0, val);
        C.el('rect', { x: x0, y: by + 1, width: Math.max(1, x1 - x0 - (stacked ? 1 : 0)), height: Math.max(2, bh - 2), rx: 2, fill: color(k) }, row);
        end = Math.max(end, x1);
        if (!stacked && S.length > 1) C.el('text', { x: x1 + 4, y: by + bh / 2 + fs * 0.33, class: 'kc-val kc-val-sm' }, row).textContent = f(val);
      });
      if (stacked || S.length === 1) C.el('text', { x: end + 6, y: cy + fs * 0.35, class: 'kc-val' }, row).textContent = f(stacked ? acc : S[0].values[i]);
      C.hoverTip(row, { title: l, rows: tipRows(spec, i, f) });
    });
    return svg;
  }

  // vertical bars (few, short labels): grouped or stacked columns, labels wrapped under them
  function vbars(box, spec, W, fs, f) {
    var S = spec.series, n = spec.labels.length, stacked = spec.type === 'stacked';
    var mm = maxOf(spec), step = C.niceStep(mm.max, 4), ymax = Math.ceil(mm.max * 1.06 / step) * step;
    var yLabW = textW(f(ymax), fs) + 12, m = { l: yLabW, r: 10, t: fs + 8, b: fs * 2.6 + 8 };
    var pw = W - m.l - m.r, slot = pw / n, H = Math.max(220, Math.min(360, W * 0.45)), ph = H - m.t - m.b;
    var lab = spec.labels.map(function (l) { return wrap(l, slot - 6, fs); });
    function y(v) { return m.t + ph - v / ymax * ph; }
    var svg = C.el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': spec.title || 'bar chart', class: 'kc-svg' }, box);
    C.yAxis(svg, m.l, m.l + pw, y, ymax, step, f);
    var gw = Math.min(slot * 0.72, 90), bw = stacked || S.length === 1 ? gw : gw / S.length;
    spec.labels.forEach(function (l, i) {
      var cx = m.l + slot * (i + 0.5);
      label(svg, cx, m.t + ph + fs + 4, lab[i], 'middle', fs).setAttribute('data-label', l);
      var col = C.el('g', { class: 'kc-row', tabindex: 0 }, svg), acc = 0;
      S.forEach(function (s, k) {
        var val = s.values[i];
        if (val == null) return;
        var bx = stacked || S.length === 1 ? cx - gw / 2 : cx - gw / 2 + bw * k;
        var b0 = stacked ? y(acc) : y(0), t0 = stacked ? y(acc + Math.max(0, val)) : y(Math.max(0, val));
        if (stacked) acc += Math.max(0, val);
        C.el('rect', { x: bx + 1, y: t0, width: Math.max(2, bw - 2), height: Math.max(1, b0 - t0 - (stacked ? 1 : 0)), rx: 2, fill: color(k) }, col);
      });
      if (stacked || S.length === 1) C.el('text', { x: cx, y: y(stacked ? acc : S[0].values[i] || 0) - 5, 'text-anchor': 'middle', class: 'kc-val' }, col).textContent = f(stacked ? acc : S[0].values[i]);
      C.hoverTip(col, { title: l, rows: tipRows(spec, i, f) });
    });
    return svg;
  }

  // line (labels as even steps) and scatter (first column as numbers)
  function lines(box, spec, W, fs, f) {
    var S = spec.series, n = spec.labels.length, scatter = spec.type === 'scatter';
    var mm = maxOf(spec), step = C.niceStep(mm.max - Math.min(0, mm.min), 4), ymax = Math.ceil(mm.max * 1.06 / step) * step;
    var yLabW = textW(f(ymax), fs) + 12, m = { l: yLabW, r: 14, t: fs + 8, b: fs * 2 + 8 };
    var H = Math.max(220, Math.min(340, W * 0.42)), pw = W - m.l - m.r, ph = H - m.t - m.b;
    var xs = spec.labels.map(function (l, i) { return scatter ? parseFloat(l) : i; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    if (x1 === x0) x1 = x0 + 1;
    function x(v) { return m.l + (v - x0) / (x1 - x0) * pw; }
    function y(v) { return m.t + ph - v / ymax * ph; }
    var svg = C.el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': spec.title || spec.type + ' chart', class: 'kc-svg' }, box);
    C.yAxis(svg, m.l, m.l + pw, y, ymax, step, f);
    var g = C.el('g', { class: 'ax' }, svg), every = Math.max(1, Math.ceil(n * textW('00000000', fs) / pw));
    spec.labels.forEach(function (l, i) { if (i % every === 0) C.el('text', { x: x(xs[i]), y: m.t + ph + fs + 4, 'text-anchor': 'middle', 'data-label': l }, g).textContent = l; });
    S.forEach(function (s, k) {
      if (!scatter) {
        var d = '';
        s.values.forEach(function (v, i) { if (v != null) d += (d ? 'L' : 'M') + x(xs[i]).toFixed(1) + ' ' + y(v).toFixed(1); });
        C.el('path', { d: d, fill: 'none', stroke: color(k), 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
      }
      s.values.forEach(function (v, i) {
        if (v == null) return;
        var dot = C.el('circle', { cx: x(xs[i]), cy: y(v), r: scatter ? 5 : 3.5, fill: color(k), class: 'kc-row', tabindex: 0 }, svg);
        C.hoverTip(dot, { title: (spec.x ? spec.x + ' ' : '') + spec.labels[i], rows: [{ color: color(k), value: f(v), name: s.name }] });
      });
    });
    return svg;
  }

  function ensureTip() {
    if (document.getElementById('tip')) return;
    var t = document.createElement('div');
    t.id = 'tip'; t.className = 'kc-tip hidden'; t.setAttribute('role', 'tooltip');
    document.body.appendChild(t);
  }

  function mountOne(code) {
    var pre = code.parentNode, prev = pre.previousSibling;
    if (prev && prev.classList && prev.classList.contains('kchart')) prev.parentNode.removeChild(prev);
    var next = pre.nextSibling;
    if (next && next.classList && next.classList.contains('kchart-err')) next.parentNode.removeChild(next);
    var spec;
    try { spec = parse(code.textContent); } catch (e) {
      pre.hidden = false;
      var err = document.createElement('p');
      err.className = 'kchart-err'; err.setAttribute('role', 'alert');
      err.textContent = 'Chart not drawn: ' + e.message;
      pre.parentNode.insertBefore(err, pre.nextSibling);
      return false;
    }
    var fig = document.createElement('figure');
    fig.className = 'kchart';
    fig.setAttribute('data-type', spec.type);
    pre.parentNode.insertBefore(fig, pre);
    pre.hidden = true;
    try { render(fig, spec); } catch (e2) {
      fig.parentNode.removeChild(fig); pre.hidden = false;
      var er = document.createElement('p'); er.className = 'kchart-err'; er.textContent = 'Chart not drawn: ' + e2.message;
      pre.parentNode.insertBefore(er, pre.nextSibling);
      return false;
    }
    fig._kcSpec = spec; fig._kcW = fig.clientWidth;
    return true;
  }

  var ro = null;
  function mountAll(root) {
    if (!C) return 0;
    ensureTip();
    var codes = Array.prototype.slice.call((root || document).querySelectorAll('pre > code.language-chart')), n = 0;
    codes.forEach(function (c) { if (mountOne(c)) n++; });
    if (window.ResizeObserver) {
      if (ro) ro.disconnect();
      ro = new ResizeObserver(function (ents) {
        ents.forEach(function (e) {
          var fig = e.target;
          if (!fig._kcSpec || Math.abs(fig.clientWidth - fig._kcW) < 24) return;
          fig._kcW = fig.clientWidth;
          render(fig, fig._kcSpec);
        });
      });
      Array.prototype.forEach.call((root || document).querySelectorAll('figure.kchart'), function (fig) { ro.observe(fig); });
    }
    return n;
  }

  // safety net (2026-12-22, a live page showed raw ```chart code): any chart block that a render path did not hand to
  // mountAll (another renderer, a partial redraw, an older page script) is drawn within about a second and a half.
  // A block already tried and refused keeps its red line and is not retried until its text changes.
  function sweep() {
    if (!C || (document.visibilityState && document.visibilityState !== 'visible')) return;
    var codes = document.querySelectorAll('pre:not([hidden]) > code.language-chart'), n = 0;
    Array.prototype.forEach.call(codes, function (c) {
      if (c.getAttribute('data-kc-tried') === c.textContent.length + '') return;
      c.setAttribute('data-kc-tried', c.textContent.length + '');
      ensureTip();
      if (mountOne(c)) {
        n++;
        if (ro) { var f = c.parentNode.previousSibling; if (f && f.classList && f.classList.contains('kchart')) ro.observe(f); }
      }
    });
    return n;
  }
  if (typeof document !== 'undefined' && typeof setInterval === 'function') setInterval(sweep, 1500);

  G.KitChart = { sweep: sweep, parse: parse, render: render, mountAll: mountAll, TYPES: TYPES };
})();
