// Chart kit charts.js: lifted 2026-12-22 from ~/project_ideas/dashboard/static/charts.js (the Day Board, which still
// loads its own copy). Only change: the helpers below are exported too. Day Board charts: plain SVG, no libraries (nothing is loaded from the network).
// Follows the dataviz skill: fixed colour order per category, 2px surface gaps, hairline grid, one y axis per chart,
// a legend for 2+ series plus sparse direct labels, a hover/focus tooltip on every chart, and a table view.
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function catColor(c) { return 'var(--c-' + String(c).replace(':', '-') + ')'; }
  function fmtH(v) {
    if (v == null) return '–';
    if (v > 0 && v < 1) return Math.round(v * 60) + ' min';
    return (Math.round(v * 10) / 10).toLocaleString() + ' h';
  }
  function fmtN(v) { return v == null ? '–' : Math.round(v).toLocaleString(); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function pd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dShort(s) { var d = pd(s); return MON[d.getMonth()] + ' ' + d.getDate(); }
  function dLong(s) { var d = pd(s); return WD[d.getDay()] + ' ' + MON[d.getMonth()] + ' ' + d.getDate(); }
  function niceStep(max, ticks) {
    var raw = max / (ticks || 4), mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }

  // ---------------------------------------------------------------- tooltip (built with textContent only)
  var tipEl = null;
  var Tip = {
    show: function (x, y, d) {
      tipEl = tipEl || document.getElementById('tip');
      tipEl.textContent = '';
      h('div', 'th', d.title, tipEl);
      (d.rows || []).forEach(function (r) {
        var row = h('div', 'tr', null, tipEl);
        var key = h('i', null, null, row); key.style.background = r.color || 'var(--muted)';
        h('b', null, r.value, row); h('span', null, r.name, row);
      });
      if (d.foot) h('div', 'tf', d.foot, tipEl);
      tipEl.classList.remove('hidden');
      var w = tipEl.offsetWidth, hh = tipEl.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      var left = x + 16, top = y + 14;
      if (left + w > vw - 8) left = x - w - 16;
      if (top + hh > vh - 8) top = y - hh - 14;
      tipEl.style.left = Math.max(8, left) + 'px'; tipEl.style.top = Math.max(8, top) + 'px';
    },
    hide: function () { if (tipEl) tipEl.classList.add('hidden'); }
  };
  function rectCenter(node) { var r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

  function legend(parent, cats, labels) {
    var lg = h('div', 'legend', null, parent);
    cats.forEach(function (c) { var s = h('span', null, null, lg); var i = h('i', null, null, s); i.style.background = catColor(c); s.appendChild(document.createTextNode(labels[c])); });
    return lg;
  }
  function tableView(parent, head, rows) {
    var d = h('details', 'table-view', null, parent);
    h('summary', null, 'Table view', d);
    var wrap = h('div', 'tv', null, d), t = h('table', null, null, wrap), tr = h('tr', null, null, h('thead', null, null, t));
    head.forEach(function (x) { h('th', null, x, tr); });
    var tb = h('tbody', null, null, t);
    rows.forEach(function (r) { var row = h('tr', null, null, tb); r.forEach(function (x) { h('td', null, x, row); }); });
  }
  function yAxis(svg, x0, x1, y, max, step, fmt) {
    var g = el('g', { class: 'ax' }, svg);
    for (var v = 0; v <= max + 1e-9; v += step) {
      var yy = Math.round(y(v)) + 0.5;
      el('line', { x1: x0, x2: x1, y1: yy, y2: yy, class: v === 0 ? 'baseline' : 'gridline' }, g);
      el('text', { x: x0 - 6, y: yy + 4, 'text-anchor': 'end' }, g).textContent = fmt(v);
    }
  }
  function xLabels(svg, n, xc, dates, yb) {
    var g = el('g', { class: 'ax' }, svg), every = Math.max(1, Math.ceil(n / 10));
    for (var i = 0; i < n; i++) {
      if ((n - 1 - i) % every) continue;
      el('text', { x: xc(i), y: yb + 16, 'text-anchor': 'middle' }, g).textContent = dShort(dates[i]);
    }
  }

  // ---------------------------------------------------------------- ranked stream (ribbons with day plateaus)
  // Each day the categories are stacked biggest on top. Round 4 (his feedback, 2026-12-18 21:3x: "what you did before
  // with the bar graph looked good ... but I don't want to see the bar graph under it"): every band is one ribbon that
  // is flat across its day's width (a plateau where the bar used to be), then eases in a smooth S (cosine) to the next
  // day's plateau. Bands that change rank cross inside that S. No bars and no dots; the stack's top follows the same
  // plateau curve through the day totals (the bands are scaled to it), so crossings can't dent it.

  // plateau curve through vals at x = 0, 1, ..., n-1: flat on [i - w, i + w] around each day, then a cosine ease
  // (monotone, never past either value) sampled S times to the next day. Returns [[x, v], ...] sorted by x.
  function plateauCurve(vals, S, w) {
    var n = vals.length, out = [];
    for (var i = 0; i < n; i++) {
      out.push([i - w, vals[i]], [i + w, vals[i]]);
      if (i === n - 1) break;
      var a = vals[i], b = vals[i + 1];
      for (var q = 1; q < S; q++) {
        var u = q / S, e = (1 - Math.cos(Math.PI * u)) / 2;
        out.push([i + w + u * (1 - 2 * w), a + (b - a) * e]);
      }
    }
    return out;
  }

  var streamCache = new WeakMap();
  function stream(host, o) {
    var days = o.days, cats = o.cats, n = days.length;
    host.textContent = '';
    legend(host, cats, o.labels);
    var box = h('div', 'chart', null, host);
    var W = Math.max(560, box.clientWidth || host.clientWidth || 900), H = o.height || 300;
    var m = { l: 40, r: 118, t: 16, b: 28 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var totals = days.map(function (d) { return cats.reduce(function (s, c) { return s + (d.values[c] || 0); }, 0); });
    var maxT = Math.max.apply(null, totals.concat([1]));
    var step = niceStep(maxT, 4), ymax = Math.ceil(maxT * 1.04 / step) * step;
    var gapX = n > 1 ? pw / (n - 1) : 0;
    function xc(i) { return m.l + (n > 1 ? i * gapX : pw / 2); }
    function y(v) { return m.t + ph - v / ymax * ph; }

    // values per band per day: cum[c][i] = [lowValue, highValue]; order[i] = biggest first
    var cum = {}, order = [];
    cats.forEach(function (c) { cum[c] = []; });
    days.forEach(function (d, i) {
      var sorted = cats.slice().sort(function (a, b) { return (d.values[a] || 0) - (d.values[b] || 0) || cats.indexOf(b) - cats.indexOf(a); });
      order.push(sorted.slice().reverse());
      var acc = 0;
      sorted.forEach(function (c) { var v = d.values[c] || 0; cum[c][i] = [acc, acc + v]; acc += v; });
    });
    // geometry in px: each band's bottom and top follow plateau curves; then every x column is scaled so the
    // highest top equals the plateau curve through the totals (no dent where bands swap; on plateaus the scale is 1)
    var S = n > 1 ? Math.max(8, Math.min(40, Math.round(gapX / 3))) : 1;
    var unit = n > 1 ? gapX : 100, PW = n > 1 ? Math.min(0.19, 18 / gapX) : 0.18, bw = 2 * PW * unit;
    var xs = plateauCurve(totals, S, PW).map(function (p) { return xc(0) + p[0] * unit; });
    function geoOf() {
      var raw = {}, T = plateauCurve(totals, S, PW).map(function (p) { return p[1]; }), E = xs.map(function () { return 0; });
      cats.forEach(function (c) {
        var bot = plateauCurve(cum[c].map(function (v) { return v[0]; }), S, PW).map(function (p) { return p[1]; });
        var tp = plateauCurve(cum[c].map(function (v) { return v[1]; }), S, PW).map(function (p) { return p[1]; });
        raw[c] = { bot: bot, thk: tp.map(function (t, k) { return t - bot[k]; }) };
        for (var k = 0; k < xs.length; k++) E[k] = Math.max(E[k], tp[k]);
      });
      var g = {};
      cats.forEach(function (c) {
        var top = [], bot = [];
        for (var k = 0; k < xs.length; k++) {
          var f = E[k] > 1e-9 ? T[k] / E[k] : 0, b0 = raw[c].bot[k] * f, t0 = b0 + raw[c].thk[k] * f;
          var lo = y(b0), hi = y(t0), tp, bt;
          if (lo - hi > 3) { tp = hi + 1; bt = lo - 1; } else if (t0 > b0 + 1e-9) { var mid = (lo + hi) / 2, hh = Math.min(0.5, (lo - hi) / 2 + 0.25); tp = mid - hh; bt = mid + hh; } else { tp = bt = lo; }
          top.push([xs[k], tp]); bot.push([xs[k], bt]);
        }
        g[c] = { top: top, bot: bot };
      });
      return g;
    }
    function line(pts, move) {
      var d = (move ? 'M' : ' L') + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(2);
      for (var k = 1; k < pts.length; k++) d += ' L' + pts[k][0].toFixed(1) + ',' + pts[k][1].toFixed(2);
      return d;
    }
    function bandPath(g) {
      return line(g.top, true) + line(g.bot.slice().reverse(), false) + ' Z';
    }
    var geo = geoOf();

    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.aria }, box);
    yAxis(svg, m.l, m.l + pw + 4, y, ymax, step, function (v) { return v + ' h'; });
    var dates = days.map(function (d) { return d.date; });
    var gx = el('g', { class: 'ax' }, svg), every = Math.max(1, Math.ceil(n / 10));
    for (var xi = 0; xi < n; xi++) if (!((n - 1 - xi) % every)) el('text', { x: xc(xi), y: m.t + ph + 16, 'text-anchor': 'middle' }, gx).textContent = dShort(dates[xi]);
    var col = el('rect', { y: m.t, height: ph, width: bw, rx: 4, class: 'daycol', visibility: 'hidden' }, svg);
    var gBands = el('g', {}, svg);
    var bands = {};
    cats.forEach(function (c) { bands[c] = el('path', { fill: catColor(c), 'fill-opacity': 0.8, stroke: 'var(--card)', 'stroke-width': 0.75, 'stroke-linejoin': 'round' }, gBands); });
    function paint(g) { cats.forEach(function (c) { bands[c].setAttribute('d', bandPath(g[c])); }); }
    var prev = streamCache.get(host);
    if (prev && prev.n === n && prev.len === (cats.length ? geo[cats[0]].top.length : 0) && !reduce) {
      var t0 = performance.now(), D = 550;
      (function frame(t) {
        var k = Math.min(1, (t - t0) / D), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, g = {};
        cats.forEach(function (c) {
          function mix(A, B) { return A.map(function (p, j) { return [p[0], B[j][1] + (p[1] - B[j][1]) * e]; }); }
          g[c] = { top: mix(geo[c].top, prev.geo[c].top), bot: mix(geo[c].bot, prev.geo[c].bot) };
        });
        paint(g);
        if (k < 1) requestAnimationFrame(frame);
      })(t0);
    } else paint(geo);
    streamCache.set(host, { n: n, len: cats.length ? geo[cats[0]].top.length : 0, geo: geo });

    // direct labels at the right end (only for segments tall enough to hold one)
    var gl = el('g', {}, svg), last = n - 1;
    cats.forEach(function (c) {
      var v = cum[c][last], hgt = y(v[0]) - y(v[1]);
      if (hgt >= 13) el('text', { x: xc(last) + bw / 2 + 8, y: (y(v[0]) + y(v[1])) / 2 + 4, class: 'lab strong' }, gl).textContent = o.labels[c] + ' ' + fmtH(v[1] - v[0]);
    });
    if (totals[last] > 0) el('text', { x: xc(last), y: y(totals[last]) - 9, 'text-anchor': 'middle', class: 'lab halo' }, gl).textContent = fmtH(totals[last]);

    var cross = el('line', { y1: m.t, y2: m.t + ph, class: 'cross', visibility: 'hidden' }, svg);
    var hit = el('rect', { x: m.l - 10, y: m.t, width: pw + 20, height: ph, class: 'hit', tabindex: 0,
      'aria-label': 'Hover or use the arrow keys to read each day' }, svg);
    var cur = n - 1;
    function show(i, cx, cy) {
      cur = i;
      col.setAttribute('x', xc(i) - bw / 2); col.setAttribute('visibility', 'visible');
      cross.setAttribute('x1', xc(i)); cross.setAttribute('x2', xc(i)); cross.setAttribute('visibility', 'visible');
      var d = days[i];
      var rows = order[i].filter(function (c) { return (d.values[c] || 0) > 0; }).map(function (c) {
        return { color: catColor(c), value: fmtH(d.values[c]), name: o.labels[c] + (o.rowNote ? o.rowNote(i, c) : '') };
      });
      Tip.show(cx, cy, { title: dLong(d.date) + ' · ' + fmtH(totals[i]), rows: rows,
        foot: (o.extra ? o.extra(i) : '') || (totals[i] ? o.foot : 'Nothing ' + (o.mode === 'done' ? 'logged' : 'planned') + ' this day') });
    }
    function idx(evt) {
      var r = svg.getBoundingClientRect(), sx = (evt.clientX - r.left) * W / r.width;
      return Math.max(0, Math.min(n - 1, Math.round((sx - m.l) / (gapX || 1))));
    }
    function off() { cross.setAttribute('visibility', 'hidden'); col.setAttribute('visibility', 'hidden'); Tip.hide(); }
    hit.addEventListener('pointermove', function (e) { show(idx(e), e.clientX, e.clientY); });
    hit.addEventListener('pointerleave', off);
    hit.addEventListener('focus', function () { var p = rectCenter(hit); show(cur, p[0], p[1]); });
    hit.addEventListener('blur', off);
    hit.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); var i = Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
      var r = svg.getBoundingClientRect(); show(i, r.left + xc(i) * r.width / W, r.top + r.height / 3);
    });
    if (o.onPick) hit.addEventListener('click', function (e) { o.onPick(days[idx(e)].date); });

    tableView(host, ['Day'].concat(cats.map(function (c) { return o.labels[c]; }), ['Total', 'Biggest']),
      days.map(function (d, i) { return [dLong(d.date)].concat(cats.map(function (c) { return d.values[c] ? (Math.round(d.values[c] * 100) / 100).toString() : '0'; }), [(Math.round(totals[i] * 100) / 100).toString(), totals[i] ? o.labels[order[i][0]] : '–']); }));
  }

  // Round 3: right-hand Sankey labels are a short title only (time + 2-4 words); the full text is on hover/click.
  var FILLER = /^(the|a|an|my|your|with|and)$/i;
  function shortLabel(label) {
    var s = String(label || '').trim(), time = '';
    var m = /~?(\d{1,2}:\d[\dx])(?:\s*[-–]\s*~?\d{1,2}:\d[\dx])?/.exec(s);   // the first time (or span) anywhere
    if (m) { time = m[1]; s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
    s = s.replace(/^(Coursework|Career|App|Exam) · /, function (x, p) { return p === 'Exam' ? 'Exam ' : ''; });
    s = s.replace(/^Your correction: /, 'Corrected to ').replace(/^([a-z]+): /, '$1 ');                         // "body: walk ..." -> "body walk ..."
    s = s.split(/\s*[(\[,;|]|:\s|\s·\s|\s[-–]\s|\.\s/)[0];       // first clause only
    var words = s.split(/\s+/).filter(function (w, i) { return w && !(i > 0 && FILLER.test(w)); }).slice(0, 4);
    while (words.length > 1 && /^[^\w\u00C0-\uFFFF]+$/.test(words[words.length - 1])) words.pop();  // no dangling "+" or "&"
    var out = words.join(' ');
    if (out.length > 30) out = out.slice(0, 29).replace(/\s+\S*$/, '') + '…';
    return (time ? time + ' ' : '') + out;
  }

  // ---------------------------------------------------------------- Sankey: total -> categories -> blocks
  // Round 5 (his note 22:2x, "very tight... a little taller"): every label gets its own line (LG px between
  // baselines), every node a minimum height, and at most MAXL right-hand labels ("+N more" rows absorb the rest).
  // Labels sit at their node's middle, so no leader lines are needed.
  function sankey(host, o) {
    host.textContent = '';
    var items = o.items.filter(function (x) { return x.hours > 0; });
    if (!items.length) { h('div', 'chart-empty', o.empty, host); return; }
    var MAXL = o.maxLabels || 12, LG = 20, MINH = 6, pad = 3, catGap = 9;
    var grouped = {};
    items.forEach(function (x) { (grouped[x.cat] = grouped[x.cat] || []).push(x); });
    // label budget: every category gets one row, then the next named row goes to whichever category's biggest
    // still-unnamed item is largest, until MAXL rows are used; the leftovers in each category merge into "+N more"
    var sorted = {}, named = {};
    Object.keys(grouped).forEach(function (c) { sorted[c] = grouped[c].slice().sort(function (a, b) { return b.hours - a.hours; }); named[c] = Math.min(sorted[c].length, sorted[c].length === 2 ? 2 : 1); });
    function rows(c, k) { var n = sorted[c].length; return n - k <= 1 ? n : k + 1; }
    function used() { return Object.keys(sorted).reduce(function (s, c) { return s + rows(c, named[c]); }, 0); }
    // first try to name each category's biggest item; if that is already too many rows, the smallest categories fall back to one row
    Object.keys(sorted).sort(function (a, b) { return sorted[a].reduce(function (s, x) { return s + x.hours; }, 0) - sorted[b].reduce(function (s, x) { return s + x.hours; }, 0); })
      .forEach(function (c) { if (used() > MAXL && sorted[c].length > 1) named[c] = 0; });
    for (;;) {
      var best = null, left = MAXL - used();
      Object.keys(sorted).forEach(function (c) {
        var k = named[c]; if (k >= sorted[c].length) return;
        if (rows(c, k + 1) - rows(c, k) > left) return;
        if (!best || sorted[c][k].hours > sorted[best][named[best]].hours) best = c;
      });
      if (!best) break;
      named[best] += 1;
      if (named[best] === sorted[best].length - 1) named[best] = sorted[best].length; // one left over: name it too
    }
    var kept = [];
    Object.keys(sorted).forEach(function (c) {
      var arr = sorted[c], k = named[c], restA = arr.slice(k);
      kept = kept.concat(arr.slice(0, k));
      if (restA.length) kept.push({ cat: c, hours: restA.reduce(function (s2, x) { return s2 + x.hours; }, 0),
        fill: restA.reduce(function (s2, x) { return s2 + x.hours * (x.fill || 0); }, 0) / Math.max(1e-9, restA.reduce(function (s2, x) { return s2 + x.hours; }, 0)),
        label: k ? '+' + restA.length + ' more' : restA.length + ' blocks', note: restA.map(function (x) { return x.label; }).join('; ').slice(0, 300) });
    });
    var allItems = items; items = kept;
    var byCat = {};
    items.forEach(function (x) { (byCat[x.cat] = byCat[x.cat] || []).push(x); });
    var cats = Object.keys(byCat).sort(function (a, b) {
      var sa = byCat[a].reduce(function (s, x) { return s + x.hours; }, 0), sb = byCat[b].reduce(function (s, x) { return s + x.hours; }, 0);
      return sb - sa || o.cats.indexOf(a) - o.cats.indexOf(b);
    });
    // block order = category order, biggest first inside each
    var order = [];
    cats.forEach(function (c) { byCat[c].forEach(function (x) { order.push(x); }); });
    legend(host, cats, o.labels);
    var box = h('div', 'chart', null, host);
    var W = Math.max(560, box.clientWidth || host.clientWidth || 900);
    var nB = order.length, T = order.reduce(function (s, x) { return s + x.hours; }, 0);
    var H = Math.max(200, Math.min(o.maxHeight || 330, nB * 24 + 50)), top0 = 12;
    // lay out the block column for a scale k; returns the bottom edge
    function layout(k) {
      var y = top0, prevC = -1e9, prevCat = null, out = [];
      order.forEach(function (x, i) {
        var hgt = Math.max(MINH, x.hours * k);
        if (i) y += x.cat === prevCat ? pad : catGap;
        y = Math.max(y, prevC + LG - hgt / 2);
        out.push({ x: x, y: y, h: hgt }); prevC = y + hgt / 2; y += hgt; prevCat = x.cat;
      });
      return { blocks: out, bottom: y };
    }
    var lo = 0, hi = (H - 2 * top0) / T, L = layout(lo);
    if (L.bottom > H - top0) H = Math.ceil(L.bottom + top0); // too many lines even at minimum size: grow
    else { for (var it = 0; it < 30; it++) { var mid = (lo + hi) / 2; if (layout(mid).bottom <= H - top0) lo = mid; else hi = mid; } L = layout(lo); }
    var blocks = L.blocks;
    // category column: each node as tall as its blocks, centred on them, LG apart, never past the edges
    var catNodes = [];
    cats.forEach(function (c) {
      var kids = blocks.filter(function (b) { return b.x.cat === c; });
      var hh = kids.reduce(function (s, b) { return s + b.h; }, 0), span0 = kids[0].y, span1 = kids[kids.length - 1].y + kids[kids.length - 1].h;
      catNodes.push({ c: c, h: hh, hours: kids.reduce(function (s, b) { return s + b.x.hours; }, 0), kids: kids, want: (span0 + span1) / 2 - hh / 2,
        doneH: kids.reduce(function (s, b) { return s + b.x.hours * (b.x.fill || 0); }, 0) });
    });
    var pe = -1e9, pc = -1e9;
    catNodes.forEach(function (cn) { cn.y = Math.max(cn.want, top0, pe + catGap, pc + LG - cn.h / 2); pe = cn.y + cn.h; pc = cn.y + cn.h / 2; });
    var ne = H - top0, nc = 1e9;
    for (var ci = catNodes.length - 1; ci >= 0; ci--) { var cn0 = catNodes[ci]; cn0.y = Math.min(cn0.y, ne - cn0.h, nc - LG - cn0.h / 2); ne = cn0.y - catGap; nc = cn0.y + cn0.h / 2; }
    var TH = catNodes.reduce(function (s, cn) { return s + cn.h; }, 0);
    var nw = 12, X0 = 70, X1 = Math.round(W * 0.30), X2 = Math.round(W * 0.56);
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.aria }, box);
    var gL = el('g', {}, svg), gN = el('g', {}, svg), gT = el('g', {}, svg);
    var defs = el('defs', {}, svg), made = {};
    function hatchFor(c) {
      var id = 'hatch-' + String(c).replace(':', '-'); if (made[id]) return; made[id] = 1;
      var pt = el('pattern', { id: id, width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
      el('rect', { width: 2.5, height: 5, fill: catColor(c) }, pt);
    }
    var ty = (H - TH) / 2, tOff = ty;
    function ribbon(xa, ya0, ya1, xb, yb0, yb1) {
      var mx = (xa + xb) / 2;
      return 'M' + xa + ',' + ya0 + ' C' + mx + ',' + ya0 + ' ' + mx + ',' + yb0 + ' ' + xb + ',' + yb0 + ' L' + xb + ',' + yb1 +
        ' C' + mx + ',' + yb1 + ' ' + mx + ',' + ya1 + ' ' + xa + ',' + ya1 + ' Z';
    }
    function hover(node, tip) {
      node.addEventListener('pointermove', function (e) { Tip.show(e.clientX, e.clientY, tip()); });
      node.addEventListener('pointerleave', Tip.hide);
      node.addEventListener('focus', function () { var p = rectCenter(node); Tip.show(p[0], p[1], tip()); });
      node.addEventListener('blur', Tip.hide);
    }
    var detail = null, picked = null;
    function pick(node, b, c) {
      node.addEventListener('click', function () {
        if (picked) picked.forEach(function (n) { n.classList.remove('on'); });
        picked = [].filter.call(svg.querySelectorAll('[data-k="' + b.k + '"]'), function () { return true; });
        picked.forEach(function (n) { n.classList.add('on'); });
        detail.textContent = '';
        var t = h('div', 'sk-detail-top', null, detail);
        var sw = h('i', 'sw', null, t); sw.style.background = catColor(c);
        h('strong', null, b.x.label, t);
        h('span', 'e-h', (P ? doneTxt(b.x.hours * (b.x.fill || 0), b.x.hours) : fmtH(b.x.hours)) + ' · ' + o.labels[c] + (b.x.inferred ? ' · inferred' : ''), t);
        if (b.x.note) h('div', 'sk-detail-note', b.x.note, detail);
        detail.classList.remove('hidden');
      });
      node.setAttribute('data-k', b.k);
      node.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); node.dispatchEvent(new MouseEvent('click')); } });
    }
    blocks.forEach(function (b, i) { b.k = 'b' + i; });
    var P = !!o.progress, BASE = P ? 0.15 : 0.32;
    function doneTxt(dh, ph) { return fmtH(dh) + ' of ' + fmtH(ph) + ' done'; }
    function fillRib(xa, a0, a1, xb, b0, b1, f, c) {   // the done part: the top f of the ribbon, same curve, darker
      if (!P || !(f > 0.005)) return;
      el('path', { d: ribbon(xa, a0, a0 + (a1 - a0) * Math.min(1, f), xb, b0, b0 + (b1 - b0) * Math.min(1, f)), fill: catColor(c), 'fill-opacity': 0.62, class: 'link-done', 'pointer-events': 'none' }, gL);
    }
    catNodes.forEach(function (cn) {
      var a0 = tOff, a1 = tOff + cn.h; tOff = a1;
      var lk = el('path', { d: ribbon(X0 + nw, a0, a1, X1, cn.y, cn.y + cn.h), fill: catColor(cn.c), 'fill-opacity': BASE, class: 'link', tabindex: 0 }, gL);
      fillRib(X0 + nw, a0, a1, X1, cn.y, cn.y + cn.h, cn.doneH / Math.max(1e-9, cn.hours), cn.c);
      hover(lk, function () { return { title: 'All hours → ' + o.labels[cn.c], rows: [{ color: catColor(cn.c), value: fmtH(cn.hours), name: Math.round(cn.hours / T * 100) + '% of ' + fmtH(T) + (P ? ' · ' + doneTxt(cn.doneH, cn.hours) : '') }] }; });
      var off = cn.y;
      cn.kids.forEach(function (b) {
        fillRib(X1 + nw, off, off + b.h, X2, b.y, b.y + b.h, b.x.fill, cn.c);
        var l2 = el('path', { d: ribbon(X1 + nw, off, off + b.h, X2, b.y, b.y + b.h), fill: catColor(cn.c), 'fill-opacity': P ? BASE : b.x.inferred ? 0.16 : 0.32, stroke: b.x.inferred ? catColor(cn.c) : null, 'stroke-dasharray': null, 'stroke-opacity': 0.6, class: 'link', tabindex: 0 }, gL);
        var tipB = function () { return { title: b.x.label, rows: [{ color: catColor(cn.c), value: fmtH(b.x.hours), name: o.labels[cn.c] + (b.x.inferred ? ' · inferred' : '') + (P ? ' · ' + doneTxt(b.x.hours * (b.x.fill || 0), b.x.hours) : '') }], foot: b.x.note || '' }; };
        hover(l2, tipB); pick(l2, b, cn.c);
        off += b.h;
        if (P) {   // progress: light node, the done part darker from the top
          el('rect', { x: X2, y: b.y, width: nw, height: b.h, rx: 3, fill: catColor(cn.c), 'fill-opacity': 0.3 }, gN);
          if (b.x.fill > 0.005) el('rect', { x: X2, y: b.y, width: nw, height: Math.max(1, b.h * Math.min(1, b.x.fill)), rx: 3, fill: catColor(cn.c) }, gN);
        } else if (b.x.inferred) { // inferred: hatched, thin solid outline
          el('rect', { x: X2, y: b.y, width: nw, height: b.h, rx: 3, fill: 'url(#hatch-' + String(cn.c).replace(':', '-') + ')', stroke: catColor(cn.c), 'stroke-dasharray': null, 'stroke-width': 1.5 }, gN);
          hatchFor(cn.c);
        } else el('rect', { x: X2, y: b.y, width: nw, height: b.h, rx: 3, fill: catColor(cn.c) }, gN);
        var label = b.x.short || (/^\+\d+ more$|^\d+ blocks$/.test(b.x.label) ? b.x.label : shortLabel(b.x.label));
        var tx = el('text', { x: X2 + nw + 8, y: b.y + b.h / 2 + 4, class: 'lab strong pickable', tabindex: 0 }, gT);
        tx.textContent = label + '  ' + (P ? fmtH(b.x.hours * (b.x.fill || 0)) + ' / ' + fmtH(b.x.hours) : fmtH(b.x.hours));
        hover(tx, tipB); pick(tx, b, cn.c);
      });
      if (P) {
        el('rect', { x: X1, y: cn.y, width: nw, height: cn.h, rx: 3, fill: catColor(cn.c), 'fill-opacity': 0.3 }, gN);
        if (cn.doneH > 0.005) el('rect', { x: X1, y: cn.y, width: nw, height: Math.max(1, cn.h * Math.min(1, cn.doneH / cn.hours)), rx: 3, fill: catColor(cn.c) }, gN);
      } else el('rect', { x: X1, y: cn.y, width: nw, height: cn.h, rx: 3, fill: catColor(cn.c) }, gN);
      el('text', { x: X1 - 8, y: cn.y + cn.h / 2 + 4, 'text-anchor': 'end', class: 'lab strong halo' }, gT).textContent = o.labels[cn.c] + ' ' + (P ? fmtH(cn.doneH) + ' / ' + fmtH(cn.hours) : fmtH(cn.hours));
    });
    el('rect', { x: X0, y: ty, width: nw, height: TH, rx: 3, fill: 'var(--accent)', 'fill-opacity': P ? 0.3 : 1 }, gN);
    var TD = items.reduce(function (s2, x) { return s2 + x.hours * (x.fill || 0); }, 0);
    if (P && TD > 0.005) el('rect', { x: X0, y: ty, width: nw, height: TH * Math.min(1, TD / T), rx: 3, fill: 'var(--accent)' }, gN);
    el('text', { x: X0 - 8, y: ty + TH / 2 - 2, 'text-anchor': 'end', class: 'lab strong' }, gT).textContent = P ? fmtH(TD) + ' / ' + fmtH(T) : fmtH(T);
    el('text', { x: X0 - 8, y: ty + TH / 2 + 13, 'text-anchor': 'end', class: 'lab' }, gT).textContent = o.totalName;
    detail = h('div', 'sk-detail hidden', null, host); detail.setAttribute('aria-live', 'polite');
    h('p', 'chart-sub sk-hint', 'Labels are short titles. Hover a strand or a label for the full text; click it to keep the details here.', host);
    if (o.progress) tableView(host, ['Category', 'Item', 'Planned h', 'Done h'], allItems.map(function (x) { return [o.labels[x.cat] || x.cat, x.label, (Math.round(x.hours * 100) / 100).toString(), (Math.round(x.hours * (x.fill || 0) * 100) / 100).toString()]; }));
    else tableView(host, ['Category', 'Item', 'Hours'], allItems.map(function (x) { return [o.labels[x.cat] || x.cat, x.label, (Math.round(x.hours * 100) / 100).toString()]; }));
  }

  // ---------------------------------------------------------------- small single-series trends
  // kind 'line' (sleep) or 'col' (kcal, protein, gym). One series, so no legend box: the card title names it.
  function trend(host, o) {
    host.textContent = '';
    var pts = o.points, n = pts.length;
    if (!pts.some(function (p) { return p.v != null || p.v2 != null; })) { h('div', 'chart-empty', o.empty || 'No data in this range', host); return; }
    var box = h('div', 'chart', null, host);
    var W = Math.max(300, box.clientWidth || host.clientWidth || 460), H = 190;
    var m = { l: 44, r: 12, t: 12, b: 26 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var maxV = Math.max.apply(null, pts.map(function (p) { return (p.v || 0) + (p.v2 || 0); }).concat([o.ref || 0, o.band ? o.band[1] : 0, 1]));
    var step = niceStep(maxV, 4), ymax = Math.ceil(maxV * 1.05 / step) * step;
    var slot = pw / Math.max(n, 1), bw = Math.max(3, Math.min(24, slot * 0.62));
    function xc(i) { return m.l + slot * (i + 0.5); }
    function y(v) { return m.t + ph - v / ymax * ph; }
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.aria }, box);
    if (o.band) el('rect', { x: m.l, width: pw, y: y(o.band[1]), height: y(o.band[0]) - y(o.band[1]), fill: 'var(--band)' }, svg);
    yAxis(svg, m.l, m.l + pw, y, ymax, step, o.fmtAxis || fmtN);
    var g = el('g', { class: 'ax' }, svg), every = Math.max(1, Math.ceil(n / 6));
    for (var i = 0; i < n; i++) if (!((n - 1 - i) % every)) el('text', { x: xc(i), y: m.t + ph + 16, 'text-anchor': 'middle' }, g).textContent = o.xLabel(pts[i]);
    if (o.ref != null) {
      el('line', { x1: m.l, x2: m.l + pw, y1: y(o.ref), y2: y(o.ref), class: 'refline' }, svg);
      el('text', { x: m.l + pw, y: y(o.ref) - 4, 'text-anchor': 'end', class: 'lab halo' }, svg).textContent = o.refLabel;
    }
    if (o.band) el('text', { x: m.l + pw, y: y(o.band[1]) - 4, 'text-anchor': 'end', class: 'lab halo' }, svg).textContent = o.bandLabel;
    var marks = [];
    if (o.kind === 'col') {
      pts.forEach(function (p, i) {
        if ((p.v == null || p.v <= 0) && !p.v2) { marks.push(null); return; }
        var x = xc(i) - bw / 2, base = y(0);
        if (p.pieces && p.pieces.length) { // separate sleeps: one segment each, stacked with a gap, own label
          var acc = 0, g = el('g', {}, svg);
          p.pieces.forEach(function (pc, k) {
            var b0 = y(acc) - (k ? 1.5 : 0), t0 = y(acc + pc.hours) + 1.5; acc += pc.hours;
            if (t0 >= b0) return;
            var rr = Math.min(3, bw / 2, (b0 - t0) / 2);
            el('rect', { x: x, y: t0, width: bw, height: b0 - t0, rx: rr, fill: pc.kind === 'nap' ? 'var(--series2)' : 'var(--series)',
              stroke: pc.kind === 'nap' ? 'var(--series)' : null, 'stroke-dasharray': null, 'stroke-width': 1.2 }, g);
            if (b0 - t0 >= 13 && bw >= 16) el('text', { x: xc(i), y: (t0 + b0) / 2 + 4, 'text-anchor': 'middle', class: 'lab seg-lab' + (pc.kind === 'nap' ? ' nap' : '') }, g).textContent = Math.round(pc.hours * 10) / 10 + (pc.kind === 'nap' ? 'n' : '');
          });
          marks.push(g); return;
        }
        if (p.v2) { // second stacked part (naps on the sleep chart), lighter, under the rounded end
          var b2 = y(p.v || 0), t2 = y((p.v || 0) + p.v2), r2 = Math.min(4, bw / 2, b2 - t2);
          el('path', { d: 'M' + x + ',' + b2 + ' L' + x + ',' + (t2 + r2) + ' Q' + x + ',' + t2 + ' ' + (x + r2) + ',' + t2 + ' L' + (x + bw - r2) + ',' + t2 + ' Q' + (x + bw) + ',' + t2 + ' ' + (x + bw) + ',' + (t2 + r2) + ' L' + (x + bw) + ',' + b2 + ' Z', fill: 'var(--series2)' }, svg);
          if (!p.v) { marks.push(null); return; }
        }
        var top = y(p.v), r = p.v2 ? 0 : Math.min(4, bw / 2, base - top);
        // 4px rounded data end, square at the baseline
        var d = 'M' + x + ',' + base + ' L' + x + ',' + (top + r) + ' Q' + x + ',' + top + ' ' + (x + r) + ',' + top +
          ' L' + (x + bw - r) + ',' + top + ' Q' + (x + bw) + ',' + top + ' ' + (x + bw) + ',' + (top + r) + ' L' + (x + bw) + ',' + base + ' Z';
        marks.push(el('path', { d: d, fill: 'var(--series)', 'fill-opacity': p.partial ? 0.45 : 1 }, svg));
      });
    } else {
      var d = '', open = false;
      pts.forEach(function (p, i) { if (p.v == null) { open = false; return; } d += (open ? ' L' : ' M') + xc(i) + ',' + y(p.v); open = true; });
      el('path', { d: d, fill: 'none', stroke: 'var(--series)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      pts.forEach(function (p, i) { marks.push(p.v == null ? null : el('circle', { cx: xc(i), cy: y(p.v), r: 4, fill: 'var(--series)', stroke: 'var(--card)', 'stroke-width': 2 }, svg)); });
    }
    // end label on the latest value
    for (var j = n - 1; j >= 0; j--) if (pts[j].v != null || pts[j].v2 != null) { el('text', { x: xc(j), y: y((pts[j].v || 0) + (pts[j].v2 || 0)) - 9, 'text-anchor': 'middle', class: 'lab strong halo' }, svg).textContent = o.fmt((pts[j].v || 0) + (pts[j].v2 || 0)); break; }
    var cross = el('line', { y1: m.t, y2: m.t + ph, class: 'cross', visibility: 'hidden' }, svg);
    var hit = el('rect', { x: m.l, y: m.t, width: pw, height: ph, class: 'hit', tabindex: 0, 'aria-label': 'Hover or use the arrow keys to read values' }, svg);
    var cur = n - 1;
    function show(i, cx, cy) {
      cur = i; var p = pts[i];
      if (lit) lit.classList.remove('mark-hover');
      lit = marks[i]; if (lit) lit.classList.add('mark-hover');
      cross.setAttribute('x1', xc(i)); cross.setAttribute('x2', xc(i)); cross.setAttribute('visibility', o.kind === 'line' ? 'visible' : 'hidden');
      var rows = [{ color: 'var(--series)', value: p.v == null ? 'not logged' : o.fmt(p.v), name: o.name }];
      if (p.pieces && p.pieces.length) rows = p.pieces.map(function (pc) { return { color: pc.kind === 'nap' ? 'var(--series2)' : 'var(--series)', value: o.fmt(pc.hours), name: pc.label + ' · ' + pc.source }; });
      else if (o.name2) rows.push({ color: 'var(--series2)', value: p.v2 == null ? 'none logged' : o.fmt(p.v2), name: o.name2 });
      Tip.show(cx, cy, { title: o.tipTitle(p), rows: rows, foot: o.tipFoot ? o.tipFoot(p) : '' });
    }
    function idx(e) { var r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) * W / r.width - m.l) / slot))); }
    hit.addEventListener('pointermove', function (e) { show(idx(e), e.clientX, e.clientY); });
    hit.addEventListener('pointerleave', function () { cross.setAttribute('visibility', 'hidden'); if (lit) lit.classList.remove('mark-hover'); Tip.hide(); });
    hit.addEventListener('focus', function () { var p = rectCenter(hit); show(cur, p[0], p[1]); });
    hit.addEventListener('blur', function () { if (lit) lit.classList.remove('mark-hover'); Tip.hide(); });
    hit.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); var i = Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
      var r = svg.getBoundingClientRect(); show(i, r.left + xc(i) * r.width / W, r.top + r.height / 3);
    });
    if (o.onPick) { hit.style.cursor = 'pointer'; hit.addEventListener('click', function (e) { o.onPick(idx(e)); });
      hit.addEventListener('keydown', function (e) { if (e.key === 'Enter') o.onPick(cur); }); }
    tableView(host, [o.colName || 'Day', o.name].concat(o.name2 ? [o.name2] : []), pts.map(function (p) { return [o.tipTitle(p), p.v == null ? '–' : o.fmt(p.v)].concat(o.name2 ? [p.v2 == null ? '–' : o.fmt(p.v2)] : []); }));
  }


  // ---------------------------------------------------------------- round 3: stacked columns (calories by macro)
  // points: [{date, segs: [{key, v}], total, note}], keys: [{key, label, color, hatch}] bottom to top. Click opens a day.
  function stackCols(host, o) {
    host.textContent = '';
    var pts = o.points, n = pts.length;
    if (!pts.some(function (p) { return p.total; })) { h('div', 'chart-empty', o.empty || 'No data in this range', host); return; }
    var lg = h('div', 'legend', null, host);
    o.keys.forEach(function (k) { var sp = h('span', null, null, lg); var i = h('i', o.hatchClass && k.hatch ? 'hatch-key' : null, null, sp); i.style.background = k.hatch ? 'repeating-linear-gradient(45deg, ' + k.color + ' 0 3px, transparent 3px 6px)' : k.color; if (k.hatch) i.style.border = '1px solid ' + k.color; sp.appendChild(document.createTextNode(k.label)); });
    var box = h('div', 'chart', null, host);
    var W = Math.max(420, box.clientWidth || host.clientWidth || 900), H = o.height || 280;
    var m = { l: 50, r: 14, t: 16, b: 26 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var maxV = Math.max.apply(null, pts.map(function (p) { return p.total || 0; }).concat([o.ref || 0, 1]));
    var step = niceStep(maxV, 4), ymax = Math.ceil(maxV * 1.06 / step) * step;
    var slot = pw / Math.max(n, 1), bw = Math.max(4, Math.min(34, slot * 0.62));
    function xc(i) { return m.l + slot * (i + 0.5); }
    function y(v) { return m.t + ph - v / ymax * ph; }
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.aria }, box);
    var defs = el('defs', {}, svg);
    o.keys.forEach(function (k) {
      if (!k.hatch) return;
      var pt = el('pattern', { id: 'sc-' + k.key, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
      el('rect', { width: 6, height: 6, fill: k.color, 'fill-opacity': 0.35 }, pt);
      el('rect', { width: 3, height: 6, fill: k.color }, pt);
    });
    yAxis(svg, m.l, m.l + pw, y, ymax, step, o.fmtAxis || fmtN);
    var g = el('g', { class: 'ax' }, svg), every = Math.max(1, Math.ceil(n / 10));
    for (var i = 0; i < n; i++) if (!((n - 1 - i) % every)) el('text', { x: xc(i), y: m.t + ph + 16, 'text-anchor': 'middle' }, g).textContent = dShort(pts[i].date);
    if (o.ref != null) {
      el('line', { x1: m.l, x2: m.l + pw, y1: y(o.ref), y2: y(o.ref), class: 'refline' }, svg);
      el('text', { x: m.l + pw, y: y(o.ref) - 4, 'text-anchor': 'end', class: 'lab halo' }, svg).textContent = o.refLabel;
    }
    var cols = [];
    pts.forEach(function (p, i) {
      var gg = el('g', { class: 'col' + (p.dim ? ' dim' : '') }, svg); cols.push(gg);
      if (!p.total) return;
      var acc = 0, x = xc(i) - bw / 2;
      o.keys.forEach(function (k, ki) {
        var v = 0; p.segs.forEach(function (sg) { if (sg.key === k.key) v = sg.v; });
        if (!(v > 0)) return;
        var b0 = y(acc), t0 = y(acc + v); acc += v;
        if (b0 - t0 < 0.5) return;
        el('rect', { x: x, y: t0 + (ki ? 0 : 0), width: bw, height: Math.max(0.5, b0 - t0 - 1), rx: 2, fill: k.hatch ? 'url(#sc-' + k.key + ')' : k.color }, gg);
      });
      if (p.flag) el('text', { x: xc(i), y: y(p.total) - 6, 'text-anchor': 'middle', class: 'lab' }, gg).textContent = p.flag;
    });
    var cross = el('rect', { y: m.t, height: ph, width: slot, class: 'daycol', visibility: 'hidden' }, svg);
    var hit = el('rect', { x: m.l, y: m.t, width: pw, height: ph, class: 'hit', tabindex: 0, 'aria-label': 'Hover or use the arrow keys to read each day; Enter or click opens it' }, svg);
    hit.style.cursor = o.onPick ? 'pointer' : 'crosshair';
    var cur = n - 1;
    function show(i, cx, cy) {
      cur = i; var p = pts[i];
      cross.setAttribute('x', m.l + slot * i); cross.setAttribute('visibility', 'visible');
      var rows = o.keys.slice().reverse().map(function (k) {
        var v = 0; p.segs.forEach(function (sg) { if (sg.key === k.key) v = sg.v; });
        return v > 0 ? { color: k.color, value: (o.fmt || fmtN)(v), name: k.label } : null;
      }).filter(Boolean);
      Tip.show(cx, cy, { title: dLong(p.date) + (p.total ? ' · ' + (o.fmt || fmtN)(p.total) : ''), rows: rows, foot: p.note || (p.total ? '' : 'Nothing logged') });
    }
    function idx(e) { var r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) * W / r.width - m.l) / slot))); }
    hit.addEventListener('pointermove', function (e) { show(idx(e), e.clientX, e.clientY); });
    hit.addEventListener('pointerleave', function () { cross.setAttribute('visibility', 'hidden'); Tip.hide(); });
    hit.addEventListener('focus', function () { var p = rectCenter(hit); show(cur, p[0], p[1]); });
    hit.addEventListener('blur', Tip.hide);
    hit.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && o.onPick) { Tip.hide(); return o.onPick(cur); }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); var i = Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
      var r = svg.getBoundingClientRect(); show(i, r.left + xc(i) * r.width / W, r.top + r.height / 3);
    });
    if (o.onPick) hit.addEventListener('click', function (e) { Tip.hide(); o.onPick(idx(e)); });
    tableView(host, ['Day'].concat(o.keys.map(function (k) { return k.label; }), ['Total']), pts.map(function (p) {
      return [dLong(p.date)].concat(o.keys.map(function (k) { var v = 0; p.segs.forEach(function (sg) { if (sg.key === k.key) v = sg.v; }); return v ? fmtN(v) : '–'; }), [p.total ? fmtN(p.total) : '–']);
    }));
  }

  // ---------------------------------------------------------------- round 3: sleep on a 24 h clock
  // One row per day; x is clock time from 18:00 the evening before to 24:00 (30 h), wider than the box, so the box
  // scrolls sideways. Night sleep is drawn from "asleep" to "woke", naps at their real times.
  function clockH(hm) { var p = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); return p ? +p[1] + p[2] / 60 : null; }
  function sleepClock(host, o) {
    host.textContent = '';
    var days = o.days, PX = o.pxPerHour || 44, X0 = 18, SPAN = 30, RH = 30, top = 26, LW = 92;
    var legend0 = h('div', 'legend', null, host);
    [['var(--series)', 'Night sleep (asleep to woke)'], ['var(--series2)', 'Nap'], ['transparent', 'Length only, times not logged']].forEach(function (k, i) {
      var sp = h('span', null, null, legend0), ii = h('i', null, null, sp); ii.style.background = k[0]; if (i === 1) ii.style.border = '1px solid var(--series)'; if (i === 2) ii.style.border = '1.5px solid var(--muted)';
      sp.appendChild(document.createTextNode(k[1]));
    });
    var wrap = h('div', 'clock-wrap', null, host);
    var names = h('div', 'clock-names', null, wrap);
    var sc = h('div', 'clock-scroll', null, wrap);
    var W = SPAN * PX + 20, H = top + days.length * RH + 6;
    names.style.paddingTop = top + 'px';
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.aria }, sc);
    function x(hh) { return 10 + (hh - X0) * PX; }
    function pos(hm, night) { var v = clockH(hm); if (v == null) return null; return (v >= 12 && night) ? v : v + 24; }
    var ga = el('g', { class: 'ax' }, svg);
    for (var t = X0; t <= X0 + SPAN; t += 1) {
      var xx = Math.round(x(t)) + 0.5, lab = ((t % 24) < 10 ? '0' : '') + (t % 24) + ':00';
      el('line', { x1: xx, x2: xx, y1: top - 4, y2: H, class: t % 3 ? 'gridline faint' : (t % 24 === 0 ? 'baseline' : 'gridline') }, ga);
      if (!(t % 3)) el('text', { x: xx, y: top - 10, 'text-anchor': 'middle' }, ga).textContent = t % 24 === 0 ? 'midnight' : lab;
    }
    days.forEach(function (d, i) {
      var y0 = top + i * RH + 6, row = h('div', 'clock-name', dShort(d.date), names);
      row.style.height = RH + 'px'; row.title = 'Night ending on ' + dLong(d.date) + ', and naps that day';
      var loose = [];
      (d.pieces || []).forEach(function (pc) {
        var night = pc.kind === 'night', a = pos(pc.start, night), b = pos(pc.end, false);
        if (night && a != null && b != null && a > b) a -= 24;      // e.g. asleep 01:30 -> woke 07:50 (both after midnight)
        if (!night && a != null && b != null && b < a) b += 24;
        var tip = { title: (night ? 'Night before ' : 'Nap on ') + dLong(d.date), rows: [{ color: night ? 'var(--series)' : 'var(--series2)', value: fmtH(pc.hours), name: pc.label }], foot: pc.source };
        if (a == null || b == null) { loose.push([pc, tip]); return; }
        var r = el('rect', { x: x(a), y: y0, width: Math.max(3, (b - a) * PX), height: RH - 12, rx: 5, tabindex: 0, class: 'sleep-span',
          fill: night ? 'var(--series)' : 'var(--series2)', stroke: night ? null : 'var(--series)', 'stroke-dasharray': null}, svg);
        hoverTip(r, tip);
      });
      loose.forEach(function (lp, k) { // length known, clock times not: a light outline ending at 'woke' (or 08:00)
        var pc = lp[0], end = pos(pc.end, false) || 32, a = end - pc.hours;
        var r = el('rect', { x: x(a), y: y0, width: Math.max(3, pc.hours * PX), height: RH - 12, rx: 5, tabindex: 0, class: 'sleep-span', fill: 'transparent', stroke: 'var(--muted)', 'stroke-dasharray': null, 'stroke-width': 1.5 }, svg);
        lp[1].foot = (lp[1].foot || '') + '\nOnly the length is logged; drawn ending at ' + (pc.end || '08:00 (a guess for the place only)') + '.';
        hoverTip(r, lp[1]);
      });
    });
    setTimeout(function () { sc.scrollLeft = Math.max(0, x(o.scrollTo || 21) - 10); }, 0);
    tableView(host, ['Day', 'Piece', 'From', 'To', 'Hours'], [].concat.apply([], days.map(function (d) { return (d.pieces || []).map(function (pc) { return [dLong(d.date), pc.kind, pc.start || '?', pc.end || '?', fmtH(pc.hours)]; }); })));
  }
  function hoverTip(node, tip) {
    node.addEventListener('pointermove', function (e) { Tip.show(e.clientX, e.clientY, tip); });
    node.addEventListener('pointerleave', Tip.hide);
    node.addEventListener('focus', function () { var p = rectCenter(node); Tip.show(p[0], p[1], tip); });
    node.addEventListener('blur', Tip.hide);
  }

  // ---------------------------------------------------------------- round 3: one day's categories, planned vs done
  function catBars(host, o) {
    host.textContent = '';
    var rows = o.rows.filter(function (r) { return r.planned > 0.04 || r.done > 0.04; });
    if (!rows.length) { h('div', 'chart-empty', 'Nothing planned or logged this day.', host); return; }
    var max = Math.max.apply(null, rows.map(function (r) { return Math.max(r.planned, r.done); }).concat([1]));
    var list = h('div', 'catbars', null, host);
    rows.forEach(function (r) {
      var b = h('button', 'catbar', null, list); b.type = 'button';
      var nm = h('span', 'cb-name', null, b); var sw = h('i', 'sw', null, nm); sw.style.background = catColor(r.cat); nm.appendChild(document.createTextNode(r.label));
      var bars = h('span', 'cb-bars', null, b);
      [['planned', 'Planned'], ['done', 'Done']].forEach(function (k) {
        var line = h('span', 'cb-line', null, bars);
        var fill = h('i', 'cb-fill ' + k[0], null, line); fill.style.width = (r[k[0]] / max * 100) + '%'; fill.style.setProperty('--c', catColor(r.cat));
        h('span', 'cb-val', k[1] + ' ' + fmtH(r[k[0]]) + (k[0] === 'done' && r.inferred ? ' (' + fmtH(r.inferred) + ' inferred)' : ''), line);
      });
      h('span', 'cb-go', r.count + ' line' + (r.count === 1 ? '' : 's') + ' ›', b);
      b.onclick = function () { o.onPick(r.cat); };
    });
  }

  // ---------------------------------------------------------------- round 3: actual vs planned, by time of day
  // Two lanes on one clock (00:00-24:00, scrolls inside its box): planned blocks, and what was logged. Overlapping
  // items in a lane share its width side by side. Hover any item for where it came from.
  function packLane(items, minDur) {
    var out = items.map(function (x) { return { x: x, col: 0, cols: 1 }; }), ends = [], cluster = [], clEnd = -1;
    function close() { var n = ends.length; cluster.forEach(function (c) { c.cols = n; }); cluster = []; ends = []; }
    out.forEach(function (it) {
      var a = it.x.a, b = Math.max(it.x.b, it.x.a + minDur);
      if (a >= clEnd) { close(); clEnd = -1; }
      var c = 0; while (c < ends.length && ends[c] > a) c++;
      ends[c] = b; it.col = c; cluster.push(it); clEnd = Math.max(clEnd, b);
    });
    close();
    return out;
  }
  function dayGrid(host, o) {
    host.textContent = '';
    var PX = o.pxPerHour || 60, H = 24 * PX, MINH = 18, minDur = MINH / PX * 60;
    var lg = h('div', 'legend dg-legend', null, host);
    [['solid', 'Logged'], ['inferred', 'Inferred (✓/📌 block, study sightings)'], ['placed', 'Length logged, place approximate'], ['point', 'Logged, no length']].forEach(function (k) {
      var sp = h('span', null, null, lg); h('i', 'dg-key ' + k[0], null, sp); sp.appendChild(document.createTextNode(k[1]));
    });
    var head = h('div', 'dg-head', null, host);
    h('span', null, '', head); h('span', null, 'Planned', head); h('span', null, 'Logged', head);
    var sc = h('div', 'dg-scroll', null, host);
    var inner = h('div', 'dg-inner', null, sc); inner.style.height = H + 'px';
    for (var t = 0; t <= 24; t++) {
      var ln = h('div', 'dg-hour' + (t % 6 ? '' : ' major'), null, inner); ln.style.top = t * PX + 'px';
      if (t < 24) h('span', 'dg-hl', (t < 10 ? '0' : '') + t + ':00', ln);
    }
    var lanes = [h('div', 'dg-lane plan', null, inner), h('div', 'dg-lane log', null, inner)];
    [o.planned, o.logged].forEach(function (items, li) {
      packLane(items, minDur).forEach(function (p) {
        var x = p.x, isPoint = x.kind === 'point' || x.b <= x.a;
        var d = h('div', 'dg-item ' + x.kind + (isPoint ? ' pt' : ''), null, lanes[li]);
        d.style.top = (x.a / 60 * PX) + 'px';
        d.style.height = isPoint ? MINH + 'px' : Math.max(MINH - 2, (x.b - x.a) / 60 * PX - 2) + 'px';
        d.style.left = 'calc(' + (p.col / p.cols * 100) + '% + 2px)';
        d.style.width = 'calc(' + (100 / p.cols) + '% - 4px)';
        d.style.setProperty('--c', catColor(x.cat === 'rest' && x.part ? 'rest-' + x.part : x.cat));
        d.tabIndex = 0;
        h('span', 'dg-t', (isPoint ? x.start : x.start + '–' + x.end) + ' ', d);
        h('span', 'dg-l', shortLabel(x.label).replace(/^~?\d{1,2}:\d[\dx]\s/, ''), d);
        hoverTip(d, { title: x.label, rows: [{ color: catColor(x.cat), value: isPoint ? x.start : x.start + '–' + x.end, name: (o.labels[x.cat] || x.cat) + ' · ' + (x.kind === 'plan' ? 'planned' : x.kind === 'point' ? 'no length' : x.kind) }], foot: x.desc || '' });
      });
    });
    if (o.now != null) { var nl = h('div', 'tl-now', null, inner); nl.style.top = (o.now / 60 * PX) + 'px'; h('span', null, 'now', nl); }
    var first = o.planned.concat(o.logged).reduce(function (m, x) { return Math.min(m, x.a); }, 24 * 60);
    var to = o.now != null ? o.now - 120 : (first < 24 * 60 ? first - 30 : 8 * 60);
    setTimeout(function () { sc.scrollTop = Math.max(0, to / 60 * PX); }, 0);
  }

  // chart kit (2026-12-22): the Day Board's export plus the helpers the ```chart block builds on, unchanged
  window.Charts = { niceStep: niceStep, legend: legend, tableView: tableView, yAxis: yAxis, el: el, hoverTip: hoverTip, dayGrid: dayGrid, shortLabel: shortLabel, stackCols: stackCols, sleepClock: sleepClock, catBars: catBars, catColor: catColor, stream: stream, plateauCurve: plateauCurve, sankey: sankey, trend: trend, Tip: Tip, fmtH: fmtH, fmtN: fmtN, dShort: dShort, dLong: dLong, pd: pd, h: h };
})();
