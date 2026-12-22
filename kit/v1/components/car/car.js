/* Car kit (kit 1.9.0): a sedan seen from above and from the side, flat, at real proportions.

     <script src="kit/v1/components/car/car.js"></script>
     svg.innerHTML = KitCar.top({x: 50, y: 50, length: 40, heading: -90, colour: '#d33'});
     svg.innerHTML = KitCar.side({x: 50, y: 80, length: 60, colour: '#d33'});

   Proportions (from the game's vehicle rules, docs/world/vehicles.md, and a typical mid-size sedan): length 4.8 m,
   width 1.85 m, height 1.45 m, wheelbase 2.8 m (58% of the length), front overhang 0.95 m, rear 1.05 m,
   tyre radius 0.33 m, greenhouse (belt line to roof) about 40% of the height. Everything scales from `length`.

   KitCar.top(opts)   from above; (x, y) = the car's centre; heading in degrees, 0 = nose to the right, -90 = up.
   KitCar.side(opts)  from the side; (x, y) = the ground point under the middle of the car; facing 1 = nose right.
   opts: length (drawing units, default 40), colour (body, default '#2f6fd6'), glass ('#bfe0f5'),
         style 'full' | 'symbol' (one colour silhouette with glass cut in the sign colour, for signs), cut (glass colour
         in symbol style, default '#fff').
   KitCar.DIMS has the numbers in metres. Plain-words page: components/car/How this works.md. */
(function (root) {
  var D = {L: 4.8, W: 1.85, Ht: 1.45, wb: 2.8, fo: 0.95, ro: 1.05, tyre: 0.33, belt: 0.88, hood: 0.92, deck: 0.98};
  function f(n) { return +n.toFixed(2); }
  function top(o) {
    o = o || {}; var k = (o.length || 40) / D.L, L = D.L * k, W = D.W * k, sym = o.style === 'symbol';
    var body = sym ? (o.colour || '#111') : (o.colour || '#2f6fd6'), glass = sym ? (o.cut || '#fff') : (o.glass || '#bfe0f5');
    var x0 = -L / 2, y0 = -W / 2, s = '<g transform="translate(' + f(o.x || 0) + ' ' + f(o.y || 0) + ') rotate(' + f(o.heading || 0) + ')">';
    if (!sym) { s += '<rect x="' + f(x0 + L * 0.17) + '" y="' + f(y0 - W * 0.04) + '" width="' + f(L * 0.13) + '" height="' + f(W * 1.08) + '" rx="' + f(W * 0.05) + '" fill="#1b1b1b"/>' +
      '<rect x="' + f(x0 + L * 0.73) + '" y="' + f(y0 - W * 0.04) + '" width="' + f(L * 0.13) + '" height="' + f(W * 1.08) + '" rx="' + f(W * 0.05) + '" fill="#1b1b1b"/>'; }
    s += '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(L) + '" height="' + f(W) + '" rx="' + f(W * 0.22) + '" fill="' + body + '"/>';
    /* nose is +x: windscreen starts ~37% back from the nose, rear window ends ~78% */
    var fw = x0 + L * 0.63, rw = x0 + L * 0.27, gi = W * 0.12;
    s += '<path d="M' + f(fw) + ' ' + f(y0 + gi) + ' L' + f(fw - L * 0.1) + ' ' + f(y0 + gi * 1.6) + ' V' + f(-y0 - gi * 1.6) + ' L' + f(fw) + ' ' + f(-y0 - gi) + ' Q' + f(fw + L * 0.03) + ' 0 ' + f(fw) + ' ' + f(y0 + gi) + ' Z" fill="' + glass + '"/>';
    s += '<path d="M' + f(rw) + ' ' + f(y0 + gi * 1.2) + ' L' + f(rw + L * 0.08) + ' ' + f(y0 + gi * 1.7) + ' V' + f(-y0 - gi * 1.7) + ' L' + f(rw) + ' ' + f(-y0 - gi * 1.2) + ' Q' + f(rw - L * 0.025) + ' 0 ' + f(rw) + ' ' + f(y0 + gi * 1.2) + ' Z" fill="' + glass + '"/>';
    if (!sym) {
      s += '<rect x="' + f(fw - L * 0.105) + '" y="' + f(y0 + gi * 1.6) + '" width="' + f(L * 0.255) + '" height="' + f(W - gi * 3.2) + '" rx="' + f(W * 0.06) + '" fill="#000" fill-opacity=".12"/>';
      s += '<rect x="' + f(fw - L * 0.02) + '" y="' + f(y0 - W * 0.07) + '" width="' + f(L * 0.035) + '" height="' + f(W * 0.08) + '" rx="1" fill="' + body + '"/>' +
           '<rect x="' + f(fw - L * 0.02) + '" y="' + f(-y0 - W * 0.01) + '" width="' + f(L * 0.035) + '" height="' + f(W * 0.08) + '" rx="1" fill="' + body + '"/>';
      s += '<rect x="' + f(-x0 - L * 0.025) + '" y="' + f(y0 + W * 0.1) + '" width="' + f(L * 0.02) + '" height="' + f(W * 0.18) + '" fill="#fff6c8"/>' +
           '<rect x="' + f(-x0 - L * 0.025) + '" y="' + f(-y0 - W * 0.28) + '" width="' + f(L * 0.02) + '" height="' + f(W * 0.18) + '" fill="#fff6c8"/>' +
           '<rect x="' + f(x0 + L * 0.005) + '" y="' + f(y0 + W * 0.1) + '" width="' + f(L * 0.02) + '" height="' + f(W * 0.2) + '" fill="#c0201a"/>' +
           '<rect x="' + f(x0 + L * 0.005) + '" y="' + f(-y0 - W * 0.3) + '" width="' + f(L * 0.02) + '" height="' + f(W * 0.2) + '" fill="#c0201a"/>';
    }
    return s + '</g>';
  }
  function side(o) {
    o = o || {}; var k = (o.length || 60) / D.L, sym = o.style === 'symbol', dir = o.facing === -1 ? -1 : 1;
    var body = sym ? (o.colour || '#111') : (o.colour || '#2f6fd6'), glass = sym ? (o.cut || '#fff') : (o.glass || '#bfe0f5');
    /* profile in metres, nose at +x, x from -L/2, y up from the ground (negated below) */
    var P = [[-2.4, 0.42], [-2.42, 0.78], [-2.3, D.deck], [-1.55, D.deck + 0.04], [-1.0, D.Ht], [0.45, D.Ht], [1.2, D.hood + 0.06],
             [2.25, D.hood - 0.04], [2.4, 0.7], [2.4, 0.4], [2.3, 0.3], [-2.3, 0.3]];
    var Gl = [[-1.42, D.belt + 0.08], [-0.95, D.Ht - 0.07], [0.4, D.Ht - 0.07], [1.05, D.belt + 0.08]];
    function pth(a) { return 'M' + a.map(function (p) { return f(p[0] * k * dir) + ' ' + f(-p[1] * k); }).join(' L') + ' Z'; }
    var s = '<g transform="translate(' + f(o.x || 0) + ' ' + f(o.y || 0) + ')">';
    s += '<path d="' + pth(P) + '" fill="' + body + '" stroke="' + body + '" stroke-width="' + f(0.12 * k) + '" stroke-linejoin="round"/>';
    s += '<path d="' + pth(Gl) + '" fill="' + glass + '"/>';
    if (!sym) s += '<line x1="' + f(-0.28 * k * dir) + '" y1="' + f(-(D.Ht - 0.05) * k) + '" x2="' + f(-0.28 * k * dir) + '" y2="' + f(-0.45 * k) + '" stroke="#000" stroke-opacity=".25" stroke-width="' + f(0.04 * k) + '"/>';
    [-D.L / 2 + D.ro, D.L / 2 - D.fo].forEach(function (wx) {
      var cx = wx * k * dir, cy = -D.tyre * k;
      s += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f((D.tyre + 0.06) * k) + '" fill="' + (sym ? glass : '#fff') + '"/>';
      s += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(D.tyre * k) + '" fill="' + (sym ? body : '#1b1b1b') + '"/>';
      if (!sym) s += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(D.tyre * 0.55 * k) + '" fill="#bfc4c9"/>';
    });
    return s + '</g>';
  }
  root.KitCar = {top: top, side: side, DIMS: D};
})(typeof window !== 'undefined' ? window : this);
