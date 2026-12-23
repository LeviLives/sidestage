/* Figure kit (kit 1.9.0; 1.14.2 adds the 'slim' and 'block' sign builds, school poses, a dress, and the handbook TCP pose): flat pictogram people for signs, diagrams and icons, drawn from body proportions.

     <script src="kit/v1/components/figure/figure.js"></script>
     el.innerHTML = '<svg viewBox="0 0 100 100">' + KitFigure.person({x: 50, y: 92, height: 70, pose: 'walk'}) + '</svg>';

   Proportions are in head units, the same numbers as pieces3d's standing figure (Pieces3D.figure):
   adult 7.5 heads: chin 1, shoulders 1.4, navel/waist 3, crotch 3.75, knees 5.5, soles 7.5; shoulders 2 heads wide,
   hips 1.5. Child 5.5 heads (bigger head, shorter legs). The figure stands on (x, y) = the point between its feet.

   KitFigure.person(opts) returns an SVG <g> string. opts:
     x, y       feet point                                              default 50, 95
     height     whole height in drawing units                           default 70
     build      'adult' | 'child' | 'slim' (school sign) | 'block' (work-zone sign)   default 'adult'
     dress      hem level in heads from the top: draws a dress/coat     default from the pose
     view       'side' (walking, facing +x or -x) | 'front'             default from the pose
     facing     1 = faces right, -1 = faces left (side view)            default 1
     pose       a name from KitFigure.POSES or a pose object            default 'stand'
     fill       colour                                                  default '#111'
   A pose object: {view, lean (deg, + forward), arms: [[upper, fore], [upper, fore]], legs: [[thigh, shin], [thigh, shin]]}
   Angles are degrees from hanging straight down; + swings forward (side view) or outward (front view).
   The first arm/leg is the far one (drawn first), the second the near one.
   KitFigure.hand(opts) returns the hand point of the near arm {x, y}, so props (a paddle pole, a shovel) attach there.
   KitFigure.POSES lists the named poses: stand, walk, walk-child, school-lead, school-follow, stop-paddle, dig.

   How it is drawn: the torso is one filled outline (shoulders, waist, hips), so there is always a waist; arms and legs
   are round-capped thick strokes from joint to joint; feet are short strokes forward. One colour, no outlines.
   Plain-words page: components/figure/How this works.md. Gallery: components/figure/index.html. */
(function (root) {
  var BUILD = {
    adult: {heads: 7.5, shoulder: 1.45, waist: 3.0, hip: 3.75, thigh: 1.8, shin: 1.75, foot: 0.45, upper: 1.45, fore: 1.55,
            headR: 0.5, chest: [1.25, 2.1], waistW: [0.8, 1.15], hipW: [1.05, 1.45], legW: 0.62, armW: 0.44},
    child: {heads: 5.5, shoulder: 1.35, waist: 2.35, hip: 2.85, thigh: 1.3, shin: 1.2, foot: 0.4, upper: 1.05, fore: 1.1,
            headR: 0.52, chest: [1.1, 1.75], waistW: [0.8, 1.1], hipW: [0.95, 1.3], legW: 0.6, armW: 0.42},
    /* 'slim': the school-crossing pictogram (MTO handbook 3-1-2). Traced from the handbook picture: about 7.5 heads,
       long torso (legs split at ~4.7 heads), thin limbs (legs ~0.38 head, arms ~0.28 head wide). */
    slim:  {heads: 7.5, shoulder: 1.45, waist: 3.3, hip: 4.7, thigh: 1.45, shin: 1.35, foot: 0.3, upper: 1.3, fore: 1.3,
            headR: 0.5, chest: [1.15, 1.5], waistW: [0.95, 1.3], hipW: [1.05, 1.4], legW: 0.38, armW: 0.28},
    /* 'block': the work-zone pictogram (traffic control person, MTO handbook 3-1-76). Traced: about 5.3 heads, a straight
       box torso with no waist, thick square-ended legs (~0.7 head) with a small gap, no feet. */
    block: {heads: 5.3, shoulder: 1.4, waist: 2.4, hip: 3.35, thigh: 1.0, shin: 0.95, foot: 0, upper: 0.8, fore: 0.85,
            headR: 0.5, chest: [1.2, 1.66], waistW: [1.1, 1.66], hipW: [1.1, 1.66], legW: 0.7, armW: 0.39, cap: 'butt'}
  };
  var POSES = {
    'stand':       {view: 'front', lean: 0, arms: [[8, 0], [8, 0]], legs: [[4, 0], [4, 0]]},
    'walk':        {view: 'side', lean: 4, arms: [[-28, 30], [30, 40]], legs: [[24, 4], [-20, -28]]},
    'walk-child':  {view: 'side', lean: 3, arms: [[-24, 24], [26, 30]], legs: [[22, 4], [-18, -26]]},
    /* school pair, traced from handbook 3-1-2 (use with build 'slim', facing -1): the smaller child leads with the
       front arm reaching forward and the elbow bent; the back hand holds a book at the hip. The taller one rests the
       front hand on the smaller child's back and carries a bag in the back hand (elbow bent back). */
    'school-lead':   {view: 'side', lean: 3, arms: [[-35, 15], [30, 22]], legs: [[-19, 0], [11, 0]], dress: 5.3},
    'school-follow': {view: 'side', lean: 5, arms: [[-50, 52], [30, 40]], legs: [[-24, -11], [13, 0]]},
    /* traffic control person facing you (handbook 3-1-76, build 'block'): the far arm straight out at shoulder height
       holding the paddle pole, the near arm out with the forearm raised, palm toward traffic. */
    'stop-paddle': {view: 'front', lean: 0, arms: [[90, 0], [90, 78]], legs: [[2, 0], [2, 0]]},
    'dig':         {view: 'side', lean: 30, arms: [[30, 25], [48, 18]], legs: [[18, -10], [-12, -6]]}
  };
  var R = Math.PI / 180;
  function f(n) { return (+n.toFixed(2)); }
  function opts(o) {
    o = o || {};
    var b = BUILD[o.build || 'adult'], pose = typeof o.pose === 'object' ? o.pose : (POSES[o.pose || 'stand'] || POSES.stand);
    var H = (o.height || 70) / b.heads;
    return {b: b, pose: pose, H: H, x: o.x == null ? 50 : o.x, y: o.y == null ? 95 : o.y,
            view: o.view || pose.view || 'side', dir: o.facing === -1 ? -1 : 1, fill: o.fill || '#111'};
  }
  /* body points in drawing units: hip centre, shoulder centre (after lean) */
  function frame(p) {
    var b = p.b, H = p.H, lean = (p.pose.lean || 0) * R * (p.view === 'side' ? 1 : 0);
    var hip = {x: p.x, y: p.y - (b.heads - b.hip) * H};
    var up = (b.hip - b.shoulder) * H;
    var sh = {x: hip.x + Math.sin(lean) * up * p.dir, y: hip.y - Math.cos(lean) * up};
    return {hip: hip, sh: sh, lean: lean};
  }
  /* a limb from a joint: angle a1 for the first segment, a2 relative to it, lengths l1 l2 */
  function limb(from, a1, a2, l1, l2, sx) {
    var t1 = a1 * R, t2 = (a1 + a2) * R;
    var j = {x: from.x + Math.sin(t1) * l1 * sx, y: from.y + Math.cos(t1) * l1};
    var e = {x: j.x + Math.sin(t2) * l2 * sx, y: j.y + Math.cos(t2) * l2};
    return [from, j, e];
  }
  function stroke(pts, w, fill, cap) {
    return '<polyline points="' + pts.map(function (q) { return f(q.x) + ',' + f(q.y); }).join(' ') +
      '" fill="none" stroke="' + fill + '" stroke-width="' + f(w) + '" stroke-linecap="' + (cap || 'round') + '" stroke-linejoin="round"/>';
  }
  function parts(o) {
    var p = opts(o), b = p.b, H = p.H, fr = frame(p), side = p.view === 'side', i = side ? 0 : 1;
    var hw = b.hipW[i] * H / 2, ww = b.waistW[i] * H / 2, cw = b.chest[i] * H / 2;
    /* torso outline: along the lean axis, from shoulders to hips */
    var ax = {x: fr.sh.x - fr.hip.x, y: fr.sh.y - fr.hip.y}, L = Math.hypot(ax.x, ax.y);
    var u = {x: ax.x / L, y: ax.y / L}, n = {x: -u.y, y: u.x};
    function at(t, w) { return [{x: fr.hip.x + u.x * L * t + n.x * w, y: fr.hip.y + u.y * L * t + n.y * w},
                                {x: fr.hip.x + u.x * L * t - n.x * w, y: fr.hip.y + u.y * L * t - n.y * w}]; }
    var wt = (b.hip - b.waist) / (b.hip - b.shoulder);
    var s0 = at(1, cw), w0 = at(wt, ww), h0 = at(-0.08, hw);
    var torso = [s0[0], w0[0], h0[0], h0[1], w0[1], s0[1]];
    var shoulderR = H * 0.32;
    var cap = {x: fr.sh.x + u.x * H * 0.5, y: fr.sh.y + u.y * H * 0.5};
    function P(q) { return f(q.x) + ' ' + f(q.y); }
    /* round shoulder cap, sides curving in to the waist and out to the hips */
    var torsoPath = 'M' + P(s0[0]) + ' Q' + P(w0[0]) + ' ' + P(h0[0]) + ' L' + P(h0[1]) + ' Q' + P(w0[1]) + ' ' + P(s0[1]) +
      ' Q' + P(cap) + ' ' + P(s0[0]) + ' Z';
    /* head and neck */
    var neckTop = {x: fr.sh.x + u.x * H * 0.3, y: fr.sh.y + u.y * H * 0.3};
    var headC = {x: fr.sh.x + u.x * H * (b.shoulder - b.headR - 0.02) + (side ? p.dir * H * 0.06 : 0),
                 y: fr.sh.y + u.y * H * (b.shoulder - b.headR - 0.02)};
    /* limbs */
    var A = p.pose.arms, Lg = p.pose.legs, out = [];
    var armRoot = function (k) { var off = side ? 0 : (k ? 1 : -1) * (cw - b.armW * H / 2);
      return {x: fr.sh.x + n.x * off + u.x * -H * 0.12, y: fr.sh.y + n.y * off + u.y * -H * 0.12}; };
    var legRoot = function (k) { var off = side ? 0 : (k ? 1 : -1) * (hw - b.legW * H / 2);
      return {x: fr.hip.x + n.x * off, y: fr.hip.y + n.y * off}; };
    var sx = function (k) { return side ? p.dir : (k ? 1 : -1); };
    var arms = [0, 1].map(function (k) { return limb(armRoot(k), A[k][0] + (side ? 0 : 0), A[k][1], b.upper * H, b.fore * H, sx(k)); });
    var legs = [0, 1].map(function (k) { return limb(legRoot(k), Lg[k][0], Lg[k][1], b.thigh * H, b.shin * H, sx(k)); });
    var feet = legs.map(function (l, k) { var e = l[2], d = side ? p.dir : (k ? 1 : -1) * 0.6;
      return [{x: e.x, y: e.y}, {x: e.x + d * b.foot * H, y: e.y}]; });
    /* a dress or coat: from the shoulders, flaring to a hem 'dress' heads below the top of the head */
    var dressPath = '';
    var dz = o && o.dress != null ? o.dress : p.pose.dress;
    if (dz) { var hemY = p.y - (b.heads - dz) * H, hw2 = H * 0.98;
      dressPath = 'M' + P(s0[0]) + ' L' + f(fr.hip.x - hw2) + ' ' + f(hemY) + ' L' + f(fr.hip.x + hw2) + ' ' + f(hemY) + ' L' + P(s0[1]) + ' Z'; }
    return {p: p, H: H, b: b, torsoPath: torsoPath, dressPath: dressPath, shoulderR: shoulderR, headC: headC, neckTop: neckTop, sh: fr.sh,
            arms: arms, legs: legs, feet: feet};
  }
  function person(o) {
    var q = parts(o), p = q.p, H = q.H, b = q.b, F = p.fill, cap = b.cap, s = '<g fill="' + F + '">';
    var foot = function (k) { return b.foot ? stroke(q.feet[k], b.legW * H * 0.8, F) : ''; };
    s += stroke(q.arms[0], b.armW * H, F) + stroke(q.legs[0], b.legW * H, F, cap) + foot(0);
    s += '<path d="' + q.torsoPath + '" stroke="' + F + '" stroke-width="' + f(H * 0.14) + '" stroke-linejoin="round"/>';
    if (q.dressPath) s += '<path d="' + q.dressPath + '" stroke="' + F + '" stroke-width="' + f(H * 0.1) + '" stroke-linejoin="round"/>';
    s += stroke([q.sh, q.neckTop], H * 0.42, F);
    s += '<circle cx="' + f(q.headC.x) + '" cy="' + f(q.headC.y) + '" r="' + f(b.headR * H) + '"/>';
    s += stroke(q.legs[1], b.legW * H, F, cap) + foot(1) + stroke(q.arms[1], b.armW * H, F);
    return s + '</g>';
  }
  function hand(o, which) { var q = parts(o); var a = q.arms[which == null ? 1 : which]; return {x: a[2].x, y: a[2].y}; }
  root.KitFigure = {person: person, hand: hand, POSES: POSES, BUILD: BUILD};
})(typeof window !== 'undefined' ? window : this);
