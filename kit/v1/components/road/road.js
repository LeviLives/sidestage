/* Road kit (kit 1.8.0): roads drawn from above at real proportions, as filled shapes (asphalt, shoulders, paint),
   never as a thick stroke with a thin stroke on top.

     <script src="kit/v1/components/road/road.js"></script>

     var r = KitRoad.road({ path: [{s: 30}, {curve: 80, turn: 20}, {s: 30}] });   // metres
     el.innerHTML = KitRoad.svg(r, {pad: 2});                                    // one <svg>, viewBox in metres
     KitRoad.mount(el, function () { return KitRoad.road({...}); });            // sized to the box, redrawn on resize

   Everything is in metres, so one drawing can be shown at any size and the proportions stay true.
   Defaults follow Ontario roads (sources and what was checked: "How this works.md"):
     lane 3.5 m (3.75 for a highway), paint 0.15 m, broken lines 3 m paint and 6 m gap, white lines between lanes
     going the same way and at the right edge, yellow between opposite directions (and at the left edge of a one-way
     road), stop line single white, crosswalk two parallel white lines.

   KitRoad.road(opts)          a road along a path. opts:
     path     [{s: metres}, {curve: radius, turn: degrees (+ right, - left as drawn)}, ...]   or
     points   [[x, y], ...] in metres; a smooth curve is drawn through them (Catmull-Rom)
     start    {x, y, heading}  heading in degrees, 0 = to the right, 90 = down (path only)      default 0, 0, 0
     lanes    lanes going the drawing's way (right side)                                       default 1
     back     lanes going the other way (left side); 0 = one-way                               default 1
     lane     lane width                                                                       default 3.5
     shoulder paved shoulder each side                                                         default 1.0
     gravel   gravel strip beyond the shoulder                                                 default 0
     centre   'dashed' (passing allowed) 'solid' 'double' 'solid-dashed' 'dashed-solid' 'none' default 'dashed'
     edges    white (and yellow) edge lines                                                    default true
     paint    paint width                                                                      default 0.15
     dash     [paint, gap]                                                                     default [3, 6]
     minPx    paint is never drawn thinner than this many screen pixels (needs pxPerM)          default 1
     pxPerM   screen pixels per metre; mount() fills it in                                     default none
     colors   {asphalt, shoulder, gravel, white, yellow}                                       default below
   KitRoad.intersection(opts)  a four-way crossing. opts as above (lanes per direction, lane, centre, paint) plus
     arm      length of each arm from the centre                                               default 30
     corner   curb corner radius                                                               default 8
     crosswalk 'lines' (two parallel white lines) 'zebra' 'none'                               default 'lines'
     stop     true: a stop line behind each crosswalk                                          default true
   Both return {svg: '<g>...</g>', box: [x0, y0, x1, y1], length}. KitRoad.svg(piece, {pad, title, rotate}) wraps it.

   Plain-words page: components/road/How this works.md. Gallery: components/road/index.html. */
(function (root) {
  'use strict';

  var COLORS = { asphalt: '#4a4c52', shoulder: '#5d5f66', gravel: '#c8bea6', white: '#f6f6f1', yellow: '#f0b81c' };
  var STEP = 0.5; // sample spacing along a path, metres

  function n2(v) { return Math.round(v * 100) / 100; }
  function rad(d) { return d * Math.PI / 180; }

  // ---- centre line samples: [{x, y, h}] with h the heading in radians (screen coordinates, y down)
  function fromPath(path, start) {
    start = start || {};
    var x = start.x || 0, y = start.y || 0, h = rad(start.heading || 0), pts = [{ x: x, y: y }];
    path.forEach(function (seg) {
      var len, k = 0;
      if (seg.curve) { len = Math.abs(rad(seg.turn || 0)) * seg.curve; k = (seg.turn < 0 ? -1 : 1) / seg.curve; }
      else len = seg.s || 0;
      var n = Math.max(1, Math.ceil(len / STEP)), ds = len / n;
      for (var i = 0; i < n; i++) {
        if (k) { // exact arc step
          var h2 = h + k * ds;
          x += (Math.sin(h2) - Math.sin(h)) / k; y += (Math.cos(h) - Math.cos(h2)) / k; h = h2;
        } else { x += Math.cos(h) * ds; y += Math.sin(h) * ds; }
        pts.push({ x: x, y: y });
      }
    });
    return pts;
  }

  function fromPoints(P) {
    if (P.length < 2) return P.map(function (p) { return { x: p[0], y: p[1] }; });
    var out = [], ext = [P[0]].concat(P, [P[P.length - 1]]);
    for (var i = 1; i < ext.length - 2; i++) {
      var p0 = ext[i - 1], p1 = ext[i], p2 = ext[i + 1], p3 = ext[i + 2];
      var seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(seg / STEP));
      for (var j = (i === 1 ? 0 : 1); j <= n; j++) {
        var t = j / n, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        });
      }
    }
    return out;
  }

  function headings(pts) {
    for (var i = 0; i < pts.length; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      pts[i].h = Math.atan2(b.y - a.y, b.x - a.x);
    }
    return pts;
  }

  // a line `o` metres to the right of the centre line (negative = left), with its own running length
  function offset(pts, o) {
    var out = [], L = 0;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = { x: p.x - Math.sin(p.h) * o, y: p.y + Math.cos(p.h) * o, h: p.h };
      if (i) L += Math.hypot(q.x - out[i - 1].x, q.y - out[i - 1].y);
      q.s = L; out.push(q);
    }
    return out;
  }

  // the part of an offset line between running lengths a and b, ends interpolated
  function cut(line, a, b) {
    var out = [];
    for (var i = 1; i < line.length; i++) {
      var p = line[i - 1], q = line[i];
      if (q.s < a || p.s > b) continue;
      var f = function (s) { var t = q.s === p.s ? 0 : (s - p.s) / (q.s - p.s); return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, h: p.h + (q.h - p.h) * t }; };
      if (!out.length) out.push(p.s < a ? f(a) : p);
      out.push(q.s > b ? f(b) : q);
    }
    return out;
  }

  function poly(pts) {
    return 'M' + pts.map(function (p) { return n2(p.x) + ' ' + n2(p.y); }).join('L') + 'Z';
  }

  // a filled band between offsets o1 and o2 along the whole centre line
  function band(pts, o1, o2) {
    return poly(offset(pts, o1).concat(offset(pts, o2).reverse()));
  }

  // one stripe of paint, centred on a line, width w; dashed if dash given
  function stripe(pts, o, w, dash) {
    var line = offset(pts, o), L = line[line.length - 1].s, d = '';
    var spans = [];
    if (!dash) spans.push([0, L]);
    else { var period = dash[0] + dash[1], first = (L % period) / 2; // centre the pattern on the road
      for (var s = first - period; s < L; s += period) { var a = Math.max(0, s), b = Math.min(L, s + dash[0]); if (b - a > 0.05) spans.push([a, b]); } }
    spans.forEach(function (sp) {
      var c = cut(line, sp[0], sp[1]);
      if (c.length < 2) return;
      var l = c.map(function (p) { return { x: p.x + Math.sin(p.h) * w / 2, y: p.y - Math.cos(p.h) * w / 2 }; });
      var r = c.map(function (p) { return { x: p.x - Math.sin(p.h) * w / 2, y: p.y + Math.cos(p.h) * w / 2 }; });
      d += poly(l.concat(r.reverse()));
    });
    return d;
  }

  function settings(o) {
    o = o || {};
    var c = {}, k;
    for (k in COLORS) c[k] = (o.colors && o.colors[k]) || COLORS[k];
    var paint = o.paint || 0.15;
    if (o.pxPerM) paint = Math.max(paint, (o.minPx == null ? 1 : o.minPx) / o.pxPerM);
    return {
      c: c, paint: paint,
      lane: o.lane || 3.5,
      lanes: o.lanes == null ? 1 : o.lanes,
      back: o.back == null ? 1 : o.back,
      shoulder: o.shoulder == null ? 1 : o.shoulder,
      gravel: o.gravel || 0,
      centre: o.centre || 'dashed',
      edges: o.edges !== false,
      dash: o.dash || [3, 6]
    };
  }

  function boxOf(paths) { // bounds from path data
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, re = /(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, m;
    paths.forEach(function (d) { re.lastIndex = 0; while ((m = re.exec(d))) { var x = +m[1], y = +m[2]; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } });
    return [x0, y0, x1, y1];
  }

  function centreStripes(pts, S, base) { // yellow paint at offset `base` (0 for a road, or along an arm)
    var y = '', w = S.paint, gap = Math.max(0.1, w), off = (gap + w) / 2; // double lines: 0.1 m apart, or one paint width when paint was widened
    switch (S.centre) {
      case 'dashed': y += stripe(pts, base, w, S.dash); break;
      case 'solid': y += stripe(pts, base, w); break;
      case 'double': y += stripe(pts, base - off, w) + stripe(pts, base + off, w); break;
      case 'solid-dashed': y += stripe(pts, base - off, w) + stripe(pts, base + off, w, S.dash); break;
      case 'dashed-solid': y += stripe(pts, base - off, w, S.dash) + stripe(pts, base + off, w); break;
    }
    return y;
  }

  function road(o) {
    o = o || {};
    var S = settings(o);
    var pts = headings(o.points ? fromPoints(o.points) : fromPath(o.path || [{ s: 40 }], o.start));
    var R = S.lanes * S.lane, Lf = S.back * S.lane, sh = S.shoulder, gr = S.gravel;
    var parts = [], white = '', yellow = '';
    if (gr) parts.push(['gravel', band(pts, -Lf - sh - gr, R + sh + gr)]);
    if (sh) parts.push(['shoulder', band(pts, -Lf - sh, R + sh)]);
    parts.push(['asphalt', band(pts, -Lf, R)]);
    if (S.edges) {
      white += stripe(pts, R - S.paint / 2, S.paint);
      if (S.back) white += stripe(pts, -Lf + S.paint / 2, S.paint);
      else yellow += stripe(pts, S.paint / 2, S.paint); // one-way: yellow at the left edge
    }
    for (var i = 1; i < S.lanes; i++) white += stripe(pts, i * S.lane, S.paint, S.dash);
    for (var j = 1; j < S.back; j++) white += stripe(pts, -j * S.lane, S.paint, S.dash);
    if (S.back && S.lanes) yellow += centreStripes(pts, S, 0);
    var svg = '<g class="kit-road">' + parts.map(function (p) { return '<path fill="' + S.c[p[0]] + '" d="' + p[1] + '"/>'; }).join('') +
      (white ? '<path fill="' + S.c.white + '" d="' + white + '"/>' : '') + (yellow ? '<path fill="' + S.c.yellow + '" d="' + yellow + '"/>' : '') + '</g>';
    var len = offset(pts, 0); len = len[len.length - 1].s;
    return { svg: svg, box: boxOf(parts.map(function (p) { return p[1]; })), length: len, centre: pts };
  }

  // ---- four-way intersection, centred on 0,0; arms go up, right, down, left
  function intersection(o) {
    o = o || {};
    var S = settings(o), hw = Math.max(S.lanes, S.back) * S.lane, arm = o.arm || 30, rc = o.corner == null ? 8 : o.corner;
    var cw = o.crosswalk || 'lines', stop = o.stop !== false;
    // outline, walked clockwise, corners as quarter circles bulging into the corner
    var out = [];
    function arc(cx, cy, a0, a1) { for (var i = 0; i <= 12; i++) { var a = rad(a0 + (a1 - a0) * i / 12); out.push({ x: cx + Math.cos(a) * rc, y: cy + Math.sin(a) * rc }); } }
    var e = hw + rc;
    out.push({ x: -hw, y: -arm }, { x: hw, y: -arm }); arc(e, -e, 180, 90);
    out.push({ x: arm, y: -hw }, { x: arm, y: hw }); arc(e, e, 270, 180);
    out.push({ x: hw, y: arm }, { x: -hw, y: arm }); arc(-e, e, 0, -90);
    out.push({ x: -arm, y: hw }, { x: -arm, y: -hw }); arc(-e, -e, 90, 0);
    var asphalt = poly(out), white = '', yellow = '';
    // each arm drawn pointing down (+y) from the centre, then turned
    var cwFrom = hw + Math.max(1, rc * 0.25), cwDepth = 3, stopAt = cwFrom + cwDepth + 1.2;
    [0, 90, 180, 270].forEach(function (deg) {
      var t = rad(deg), cs = Math.cos(t), sn = Math.sin(t);
      function T(p) { return { x: p.x * cs - p.y * sn, y: p.x * sn + p.y * cs }; }
      function seg(y0, y1) { return headings(fromPath([{ s: y1 - y0 }], { x: 0, y: y0, heading: 90 })).map(function (p) { var q = T(p); q.h = p.h + t; return q; }); }
      var lineFrom = cw === 'none' ? hw : stopAt + (stop ? 0.3 : 0), pts = seg(lineFrom, arm);
      // driving down this arm, the right side (screen -x) is traffic leaving; traffic arriving is on +x
      yellow += centreStripes(pts, S, 0);
      for (var i = 1; i < S.lanes; i++) white += stripe(pts, -i * S.lane, S.paint, S.dash);
      for (var j = 1; j < S.back; j++) white += stripe(pts, j * S.lane, S.paint);
      if (cw !== 'none') {
        var across = headings(fromPath([{ s: 2 * hw }], { x: -hw, y: 0, heading: 0 }));
        function at(y) { return across.map(function (p) { var q = T({ x: p.x, y: p.y + y }); q.h = p.h + t; return q; }); }
        if (cw === 'zebra') {
          for (var x = -hw + 0.3; x < hw - 0.3; x += 1.2) { var bar = headings(fromPath([{ s: cwDepth }], { x: x + 0.3, y: cwFrom, heading: 90 })).map(function (p) { var q = T(p); q.h = p.h + t; return q; }); white += stripe(bar, 0, 0.6); }
        } else white += stripe(at(cwFrom), 0, Math.max(S.paint, 0.2)) + stripe(at(cwFrom + cwDepth), 0, Math.max(S.paint, 0.2));
        if (stop) { var sb = headings(fromPath([{ s: S.back * S.lane - 0.2 }], { x: 0.2, y: stopAt, heading: 0 })).map(function (p) { var q = T(p); q.h = p.h + t; return q; }); white += stripe(sb, 0, Math.max(0.4, S.paint)); }
      }
    });
    var svg = '<g class="kit-road kit-road-x"><path fill="' + S.c.asphalt + '" d="' + asphalt + '"/>' +
      (white ? '<path fill="' + S.c.white + '" d="' + white + '"/>' : '') + (yellow ? '<path fill="' + S.c.yellow + '" d="' + yellow + '"/>' : '') + '</g>';
    return { svg: svg, box: [-arm, -arm, arm, arm], length: 2 * arm };
  }

  function svg(piece, o) {
    o = o || {};
    var p = o.pad == null ? 1 : o.pad, b = piece.box, w = b[2] - b[0] + 2 * p, h = b[3] - b[1] + 2 * p;
    var inner = piece.svg, vb;
    if (o.rotate) { // 90: turn a left-to-right road into a top-to-bottom one
      inner = '<g transform="rotate(90)">' + inner + '</g>';
      vb = [-b[3] - p, b[0] - p, h, w];
    } else vb = [b[0] - p, b[1] - p, w, h];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.map(n2).join(' ') + '"' +
      (o.title ? ' role="img" aria-label="' + String(o.title).replace(/"/g, '&quot;') + '"' : ' aria-hidden="true"') +
      ' preserveAspectRatio="' + (o.fit || 'xMidYMid meet') + '" style="display:block;width:100%;height:100%">' +
      (o.title ? '<title>' + String(o.title).replace(/</g, '&lt;') + '</title>' : '') + inner + '</svg>';
  }

  // draws into el at its current size (so paint stays at least minPx wide), and again when the box changes size
  function mount(el, build, o) {
    o = o || {};
    function draw() {
      var first = build(null), b = first.box, pad = o.pad == null ? 1 : o.pad;
      var wM = (o.rotate ? b[3] - b[1] : b[2] - b[0]) + 2 * pad, hM = (o.rotate ? b[2] - b[0] : b[3] - b[1]) + 2 * pad;
      var px = Math.min(el.clientWidth / wM, (el.clientHeight || Infinity) / hM) || 0;
      el.innerHTML = svg(px ? build(px) : first, o);
    }
    draw();
    if (root.ResizeObserver) { var last = 0; new root.ResizeObserver(function () { var w = el.clientWidth + 'x' + el.clientHeight; if (w !== last) { last = w; draw(); } }).observe(el); }
    return draw;
  }

  var KitRoad = { road: road, intersection: intersection, svg: svg, mount: mount, COLORS: COLORS,
    _offset: offset, _headings: headings, _fromPath: fromPath };
  root.KitRoad = KitRoad;
  if (root.Kit) root.Kit.road = KitRoad;
})(typeof window !== 'undefined' ? window : globalThis);
