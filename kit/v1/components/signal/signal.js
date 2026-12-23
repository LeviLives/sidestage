/* Traffic-light kit (kit 1.9.0): vertical signal heads seen from the front, at real proportions.

     <script src="kit/v1/components/signal/signal.js"></script>
     svg.innerHTML = KitSignal.head({x: 50, y: 50, height: 90, on: 'red', flash: true});

   Proportions are traced from the MTO Driver's Handbook pictures (1.14.2): 'full' heads are 0.43 as wide as tall with a
   square door per lamp and a soft visor shadow (the earlier black visor arcs and the 1/3-wide housing did not match). A backplate, when asked for, adds 1/3 of a section each side with a yellow border.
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
  var COL = {red: ['#ee2a1f', '#5a1f17'], amber: ['#ffb400', '#7a5410'], green: ['#16b25a', '#1d4a26'], arrow: ['#16b25a', '#151a17']};
  function f(n) { return +n.toFixed(2); }
  function arrow(cx, cy, r, dir, fill) {
    var a = {up: 0, right: 90, left: -90}[dir] || 0, s = r * 0.62;
    return '<path transform="translate(' + f(cx) + ' ' + f(cy) + ') rotate(' + a + ')" d="M0 ' + f(-s) + ' L' + f(s * 0.72) + ' ' + f(-s * 0.1) +
      ' H' + f(s * 0.24) + ' V' + f(s) + ' H' + f(-s * 0.24) + ' V' + f(-s * 0.1) + ' H' + f(-s * 0.72) + ' Z" fill="' + fill + '"/>';
  }
  var uid = 0;
  /* 'full' style traced from the MTO Driver's Handbook traffic-light pictures (3-2-2 to 3-2-15): a yellow housing about
     0.43 as wide as it is tall, each lamp in its own slightly lighter square door, the lens about 0.62 of the housing
     width, a soft visor shadow on the lens's upper right, the lit lens with a glow and a highlight. 'symbol' style is
     the flat black head on the signal-ahead warning sign (3-1-56a, about 0.39 wide). */
  function head(o) {
    o = o || {};
    var lamps = o.lamps || ['red', 'amber', 'green'], n = lamps.length, H = o.height || 90;
    var full = (o.style || 'full') === 'full', W = H * (full ? 0.43 : 0.39) * 3 / Math.max(n, 3);
    var x = o.x == null ? 50 : o.x, y = o.y == null ? 50 : o.y, x0 = x - W / 2, y0 = y - H / 2;
    var on = o.on == null ? [] : [].concat(o.on), hous = o.housing || '#f2c200', id = 'ks' + (++uid);
    var pad = full ? W * 0.07 : W * 0.1, S = (H - 2 * pad) / n, s = '<g>';
    if (full) s += '<defs><radialGradient id="' + id + 'g"><stop offset=".45" stop-color="#fff" stop-opacity=".0"/><stop offset=".6" stop-color="#ff9a3c" stop-opacity=".55"/>' +
      '<stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>';
    if (o.backplate) { var m = S / 3; s += '<rect x="' + f(x0 - m) + '" y="' + f(y0 - m * 0.5) + '" width="' + f(W + 2 * m) + '" height="' + f(H + m) +
      '" rx="' + f(m * 0.5) + '" fill="#111" stroke="#f5c400" stroke-width="' + f(m * 0.28) + '"/>'; }
    s += '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(H) + '" rx="' + f(W * (full ? 0.14 : 0.12)) + '" fill="' + (full ? hous : '#111') + '"' +
      (full ? ' stroke="#b58e00" stroke-width="' + f(W * 0.025) + '"' : '') + '/>';
    lamps.forEach(function (l, i) {
      var cy = y0 + pad + S * (i + 0.5), r = full ? W * 0.31 : Math.min(S * 0.5 * 300 / 360, W * 0.36), lit = on.indexOf(l) >= 0, isArrow = ['left', 'right', 'up'].indexOf(l) >= 0;
      var c = isArrow ? COL.arrow : COL[l];
      if (full) {
        var d = Math.min(W - 2 * pad, S - pad * 0.8);
        s += '<rect x="' + f(x - d / 2) + '" y="' + f(cy - d / 2) + '" width="' + f(d) + '" height="' + f(d) + '" rx="' + f(W * 0.05) + '" fill="#f7d443" stroke="#c49b00" stroke-width="' + f(W * 0.018) + '"/>';
        if (lit) s += '<circle cx="' + f(x) + '" cy="' + f(cy) + '" r="' + f(r * 1.6) + '" fill="url(#' + id + 'g)"/>';
        /* visor shadow: a dark disc offset up and right, the lens drawn over it leaves a crescent */
        s += '<circle cx="' + f(x + r * 0.16) + '" cy="' + f(cy - r * 0.14) + '" r="' + f(r * 1.02) + '" fill="#3b2e05" fill-opacity=".75"/>';
      }
      var lx = full ? x - r * 0.04 : x, ly = full ? cy + r * 0.04 : cy;
      if (!full) s += '<circle cx="' + f(x) + '" cy="' + f(cy) + '" r="' + f(r) + '" fill="#0d0d0d"/>';
      if (isArrow) s += '<circle cx="' + f(lx) + '" cy="' + f(ly) + '" r="' + f(r * 0.94) + '" fill="#0d0d0d"/>' + arrow(lx, ly, r * 0.9, l, lit ? c[0] : '#2b3a30');
      else s += '<circle cx="' + f(lx) + '" cy="' + f(ly) + '" r="' + f(full ? r * 0.94 : r * 0.88) + '" fill="' + (lit ? c[0] : c[1]) + '"/>';
      if (lit && full && !isArrow) s += '<circle cx="' + f(lx - r * 0.28) + '" cy="' + f(ly - r * 0.3) + '" r="' + f(r * 0.34) + '" fill="#fff" fill-opacity=".5"/>';
      if (lit && o.flash) { for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4 + Math.PI / 8, c1 = Math.cos(a), s1 = Math.sin(a);
        s += '<line x1="' + f(x + c1 * r * 1.25) + '" y1="' + f(cy + s1 * r * 1.25) + '" x2="' + f(x + c1 * r * 1.7) + '" y2="' + f(cy + s1 * r * 1.7) +
          '" stroke="' + (full ? '#fff6d0' : c[0]) + '" stroke-opacity="' + (full ? '.95' : '1') + '" stroke-width="' + f(W * 0.045) + '" stroke-linecap="round"/>'; } }
    });
    return s + '</g>';
  }
  root.KitSignal = {head: head, COLOURS: COL};
})(typeof window !== 'undefined' ? window : this);
