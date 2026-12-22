/* Traffic-light kit (kit 1.9.0): vertical signal heads seen from the front, at real proportions.

     <script src="kit/v1/components/signal/signal.js"></script>
     svg.innerHTML = KitSignal.head({x: 50, y: 50, height: 90, on: 'red', flash: true});

   Sizes follow a standard 3-section head with 300 mm lenses: each section about 360 mm square, so the head is
   about 1.08 m tall and 0.36 m wide (width = 1/3 of the height); the lens is 300/360 of the section. A visor (hood)
   sits over each lens. A backplate, when asked for, adds 1/3 of a section each side with a yellow border.
   Housing colour defaults to the yellow used in the MTO Driver's Handbook pictures (3-2-1 to 3-2-15).

   KitSignal.head(opts) returns an SVG <g> string, centred on (x, y). opts:
     x, y, height                                                    default 50, 50, 90
     lamps      top to bottom, each 'red' | 'amber' | 'green' | 'left' | 'right' | 'up' (green arrows)
                                                                     default ['red', 'amber', 'green']
     on         which lamp(s) are lit: a name or an array; [] = dark   default []
     flash      true: rays around the lit lamps (a flashing signal)   default false
     housing    housing colour                                        default '#f2c200'
     backplate  false | true (black with a yellow border)             default false
     style      'full' (visors, lens highlights) | 'symbol' (flat, for a warning sign)   default 'full'
   KitSignal.COLOURS has the lens colours (lit and dark).
   Plain-words page: components/signal/How this works.md. Gallery: components/signal/index.html. */
(function (root) {
  var COL = {red: ['#ee2a1f', '#3b1715'], amber: ['#ffb400', '#3d2e10'], green: ['#16b25a', '#12311f'], arrow: ['#16b25a', '#151a17']};
  function f(n) { return +n.toFixed(2); }
  function arrow(cx, cy, r, dir, fill) {
    var a = {up: 0, right: 90, left: -90}[dir] || 0, s = r * 0.62;
    return '<path transform="translate(' + f(cx) + ' ' + f(cy) + ') rotate(' + a + ')" d="M0 ' + f(-s) + ' L' + f(s * 0.72) + ' ' + f(-s * 0.1) +
      ' H' + f(s * 0.24) + ' V' + f(s) + ' H' + f(-s * 0.24) + ' V' + f(-s * 0.1) + ' H' + f(-s * 0.72) + ' Z" fill="' + fill + '"/>';
  }
  function head(o) {
    o = o || {};
    var lamps = o.lamps || ['red', 'amber', 'green'], n = lamps.length, H = o.height || 90, S = H / n, W = S;
    var x = o.x == null ? 50 : o.x, y = o.y == null ? 50 : o.y, x0 = x - W / 2, y0 = y - H / 2;
    var on = o.on == null ? [] : [].concat(o.on), full = (o.style || 'full') === 'full', hous = o.housing || '#f2c200';
    var s = '<g>';
    if (o.backplate) { var m = S / 3; s += '<rect x="' + f(x0 - m) + '" y="' + f(y0 - m * 0.5) + '" width="' + f(W + 2 * m) + '" height="' + f(H + m) +
      '" rx="' + f(m * 0.5) + '" fill="#111" stroke="#f5c400" stroke-width="' + f(m * 0.28) + '"/>'; }
    s += '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(H) + '" rx="' + f(S * 0.16) + '" fill="' + (full ? hous : '#111') + '"' +
      (full ? ' stroke="#9c7c00" stroke-width="' + f(S * 0.03) + '"' : '') + '/>';
    lamps.forEach(function (l, i) {
      var cy = y0 + S * (i + 0.5), r = S * 0.5 * 300 / 360, lit = on.indexOf(l) >= 0, isArrow = ['left', 'right', 'up'].indexOf(l) >= 0;
      var c = isArrow ? COL.arrow : COL[l];
      if (full && i) s += '<line x1="' + f(x0 + S * 0.08) + '" y1="' + f(y0 + S * i) + '" x2="' + f(x0 + W - S * 0.08) + '" y2="' + f(y0 + S * i) + '" stroke="#9c7c00" stroke-width="' + f(S * 0.025) + '"/>';
      if (lit && full) s += '<circle cx="' + f(x) + '" cy="' + f(cy) + '" r="' + f(r * 1.32) + '" fill="' + c[0] + '" fill-opacity=".22"/>';
      s += '<circle cx="' + f(x) + '" cy="' + f(cy) + '" r="' + f(r) + '" fill="#0d0d0d"/>';
      if (isArrow) s += arrow(x, cy, r * 0.9, l, lit ? c[0] : '#2b3a30');
      else s += '<circle cx="' + f(x) + '" cy="' + f(cy) + '" r="' + f(r * 0.88) + '" fill="' + (lit ? c[0] : c[1]) + '"/>';
      if (lit && full && !isArrow) s += '<circle cx="' + f(x - r * 0.3) + '" cy="' + f(cy - r * 0.3) + '" r="' + f(r * 0.28) + '" fill="#fff" fill-opacity=".45"/>';
      if (full) s += '<path d="M' + f(x - r * 1.05) + ' ' + f(cy - r * 0.15) + ' A' + f(r * 1.05) + ' ' + f(r * 1.05) + ' 0 0 1 ' + f(x + r * 1.05) + ' ' + f(cy - r * 0.15) +
        '" fill="none" stroke="#1a1a1a" stroke-width="' + f(S * 0.07) + '" stroke-linecap="round"/>';
      if (lit && o.flash) { for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4 + Math.PI / 8, c1 = Math.cos(a), s1 = Math.sin(a);
        s += '<line x1="' + f(x + c1 * r * 1.45) + '" y1="' + f(cy + s1 * r * 1.45) + '" x2="' + f(x + c1 * r * 1.85) + '" y2="' + f(cy + s1 * r * 1.85) +
          '" stroke="' + c[0] + '" stroke-width="' + f(S * 0.06) + '" stroke-linecap="round"/>'; } }
    });
    return s + '</g>';
  }
  root.KitSignal = {head: head, COLOURS: COL};
})(typeof window !== 'undefined' ? window : this);
