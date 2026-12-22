/*
  KitThinFilm: the soap-bubble (thin-film) texture, for the web. Part of Levi's UI kit (functions/thinfilm.js).

  What it is. A very thin film reflects light from its top and from its bottom. The two reflections add up for some
  wavelengths and cancel for others, depending on how thick the film is, so thickness becomes colour. This file works
  that out from the physics (no hand-picked rainbow) and paints a film whose thickness drains thin at the top and is
  stirred by a few whirls, like a real bubble.

  Source. The SpeckLog (Acne app) session built the first one as a demo page with a Python simulator:
    ~/Library/Application Support/Claude/side-session-notes/local_fabc2925-185a-467c-be6e-d5476a2aa43e/thinfilm-1219/
    (physics_ref.py, physics-spec.md, src/index.src.html "bubble" mode; team note in ~/.claude/team/updates/specklog.md)
  This is a fresh implementation of the same physics for the kit, not a copy of their shader: plain JavaScript on a
  2D canvas (their page needs WebGL and baked tables), one small file, no build step, and it runs in headless Chrome.
  What is the same: the exact single-film (Airy) reflectance for both polarisations, daylight (D65) weighting, the CIE
  1931 colour matching fit by Wyman, Sloan and Shirley (2013), gamut mapping toward grey, a film that drains thin at
  the top with vortices, and a thicker rim. What is new here: the "pearl" backing for light icons, and the dome shape
  that follows a rounded square.

  Use.
    KitThinFilm.dataURL(256, { seed: 3, thickness: 230, swirl: 1, backing: 'pearl' })   -> a PNG data URL
    KitThinFilm.toCanvas(256, opts)                                                    -> a <canvas>
    KitThinFilm.render(64, opts)        -> { size, data } RGBA bytes (no page needed; used by the tests under jsc)
    KitThinFilm.colour(thicknessNm, cosAngle) -> [r, g, b] linear light, the film colour itself

  Options (all optional): seed (any number), thickness (film thickness in nm at the middle, 120 to 420), variation
  (nm of unevenness, 0 to 140), swirl (0 none to 2 strong), strength (0 to 1, how much film colour shows), backing
  ('pearl' for light icons, 'dark' for a bubble on black), dome (0 flat to 1 full bubble curve), round (2 a circle,
  4 a rounded square), light (brightness, 0.5 to 1.6).
*/
(function (root) {
  'use strict';

  // ---- colour science: wavelengths 380..780 nm in 10 nm steps ----
  var LAM = [], i;
  for (i = 380; i <= 780; i += 10) LAM.push(i);
  var D65 = [49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81, 109.35, 107.80,
    104.79, 107.69, 104.41, 104.05, 100.00, 96.33, 95.79, 88.69, 90.01, 89.60, 87.70, 83.29, 83.70, 80.03, 80.21,
    82.28, 78.28, 69.72, 71.61, 74.35, 61.60, 69.89, 75.09, 63.59, 46.42, 66.81, 63.38];
  function lobe(l, mu, s1, s2) { var t = (l - mu) / (l < mu ? s1 : s2); return Math.exp(-0.5 * t * t); }
  function cmf(l) {   // CIE 1931 2-degree observer, multi-lobe fit (Wyman, Sloan, Shirley 2013)
    return [1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2),
      0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1),
      1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8)];
  }
  var W = LAM.map(function (l, k) { var c = cmf(l); return [c[0] * D65[k], c[1] * D65[k], c[2] * D65[k]]; });
  var XYZW = [0, 0, 0];
  W.forEach(function (w) { XYZW[0] += w[0]; XYZW[1] += w[1]; XYZW[2] += w[2]; });
  var M = [[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]];
  function xyzToRgb(X, Y, Z) { return M.map(function (r) { return r[0] * X + r[1] * Y + r[2] * Z; }); }
  var RGBW = xyzToRgb(XYZW[0] / XYZW[1], 1, XYZW[2] / XYZW[1]);   // white balance: a perfect mirror comes out (1, 1, 1)

  function specToLin(R) {   // reflectance per wavelength -> linear sRGB
    var X = 0, Y = 0, Z = 0;
    for (var k = 0; k < LAM.length; k++) { X += R[k] * W[k][0]; Y += R[k] * W[k][1]; Z += R[k] * W[k][2]; }
    var c = xyzToRgb(X / XYZW[1], Y / XYZW[1], Z / XYZW[1]);
    return [c[0] / RGBW[0], c[1] / RGBW[1], c[2] / RGBW[2]];
  }
  function gamut(c) {   // colours a screen can't show are pulled toward grey of the same brightness, never clipped to white
    var Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], mn = Math.min(c[0], c[1], c[2]);
    if (mn >= 0) return c;
    var t = Y / Math.max(Y - mn, 1e-9);
    return [Y + (c[0] - Y) * t, Y + (c[1] - Y) * t, Y + (c[2] - Y) * t];
  }

  // ---- the film: exact reflectance of one free-standing film (air, film of index n, air), unpolarised ----
  function reflectance(d, cos0, n) {
    var sin2 = (1 - cos0 * cos0) / (n * n), cos1 = Math.sqrt(1 - sin2);
    var rs = (cos0 - n * cos1) / (cos0 + n * cos1), rp = (n * cos0 - cos1) / (n * cos0 + cos1);
    var out = new Array(LAM.length);
    for (var k = 0; k < LAM.length; k++) {
      var beta = 2 * Math.PI * n * d * cos1 / LAM[k], s2 = Math.sin(beta); s2 *= s2;
      var c2 = 1 - 2 * s2;   // cos(2 beta)
      var Rs = 4 * rs * rs * s2 / (1 - 2 * rs * rs * c2 + Math.pow(rs, 4));
      var Rp = 4 * rp * rp * s2 / (1 - 2 * rp * rp * c2 + Math.pow(rp, 4));
      out[k] = 0.5 * (Rs + Rp);
    }
    return out;
  }
  function colour(d, cos0, n) { return gamut(specToLin(reflectance(Math.max(d, 0), Math.min(Math.max(cos0, 0.05), 1), n || 1.33))); }

  // ---- a table of colours by thickness and angle, made once ----
  var ND = 351, DSTEP = 2, NA = 9, COSMIN = 0.2, table = null, GAIN = 1;
  function build() {
    table = new Float32Array(ND * NA * 3);
    var mx = 0, a, k, c;
    for (a = 0; a < NA; a++) for (k = 0; k < ND; k++) {
      c = colour(k * DSTEP, 1 - a * (1 - COSMIN) / (NA - 1));
      table.set(c, (a * ND + k) * 3);
      if (a === 0) mx = Math.max(mx, c[0], c[1], c[2]);
    }
    GAIN = 1 / mx;   // a soap film reflects only a few percent, so the brightest face-on colour is scaled to 1
  }
  function lut(d, cos0, out) {
    if (!table) build();
    var x = Math.min(Math.max(d / DSTEP, 0), ND - 1.001), y = Math.min(Math.max((1 - cos0) / (1 - COSMIN) * (NA - 1), 0), NA - 1.001);
    var x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, p = (y0 * ND + x0) * 3, q = p + ND * 3;
    for (var j = 0; j < 3; j++) {
      out[j] = GAIN * ((table[p + j] * (1 - fx) + table[p + 3 + j] * fx) * (1 - fy) + (table[q + j] * (1 - fx) + table[q + 3 + j] * fx) * fy);
    }
    return out;
  }

  // ---- smooth noise, the same on every machine for the same seed ----
  function hash(ix, iy, s) {
    var h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(s | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    var ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    var a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y, s) {   // 0..1, three octaves
    return (vnoise(x, y, s) * 0.57 + vnoise(x * 2.03 + 11.3, y * 2.03 + 7.1, s + 1) * 0.29 + vnoise(x * 4.1 + 3.7, y * 4.1 + 19.9, s + 2) * 0.14);
  }
  function sstep(a, b, x) { var t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }

  var DEFAULTS = { seed: 1, thickness: 230, variation: 70, swirl: 1, strength: 0.85, backing: 'pearl', dome: 0.8, round: 4, light: 1 };
  function withDefaults(o) { var r = {}, k; for (k in DEFAULTS) r[k] = (o && o[k] != null) ? o[k] : DEFAULTS[k]; return r; }

  // Film thickness in nm at a point. x and y run from -1 to 1, y pointing down. Thin at the top (the film drains),
  // stirred by three whirls, a little uneven.
  function thicknessAt(x, y, o) {
    var s = Math.round(o.seed * 16) | 0, qx = x, qy = y, k;
    for (k = 0; k < 3; k++) {
      var vx = (hash(k * 3 + 1, 5, s) * 2 - 1) * 0.5, vy = (hash(k * 3 + 2, 9, s) * 2 - 1) * 0.5;
      if (k === 0) { vx = -0.38 + 0.12 * vx; vy = 0.34 + 0.12 * vy; }   // one strong whirl, lower left
      var dx = qx - vx, dy = qy - vy, rr = dx * dx + dy * dy;
      var a = o.swirl * (k === 0 ? 4.6 : (k === 1 ? -2.4 : 1.7)) * Math.exp(-rr / (k === 0 ? 0.12 : 0.07));
      var ca = Math.cos(a), sa = Math.sin(a);
      qx = vx + ca * dx - sa * dy; qy = vy + sa * dx + ca * dy;
    }
    qx += 0.05 * (fbm(qx * 3 + 1.7, qy * 3, s + 7) - 0.5); qy += 0.05 * (fbm(qx * 3, qy * 3 + 4.2, s + 8) - 0.5);
    var drain = Math.min(Math.max(0.5 + 0.5 * qy, 0), 1);                 // 0 at the top, 1 at the bottom
    return o.thickness * (0.80 + 0.30 * Math.pow(drain, 0.7)) + o.variation * 2 * (fbm(qx * 1.9 + 3.1, qy * 1.9 + 8.6, s + 3) - 0.5);
  }

  function oetf(c) { c = Math.min(Math.max(c, 0), 1); return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }

  // Paint the film into RGBA bytes. No page needed.
  function render(size, opts) {
    var o = withDefaults(opts), data = new Uint8ClampedArray(size * size * 4), t = [0, 0, 0];
    var p = o.round, pearl = o.backing !== 'dark';
    for (var j = 0; j < size; j++) for (var ix = 0; ix < size; ix++) {
      var x = (ix + 0.5) / size * 2 - 1, y = (j + 0.5) / size * 2 - 1;
      // the surface: a dome over the shape. r is 0 in the middle and 1 on the outline (a circle, or a rounded square)
      var r = Math.pow(Math.pow(Math.abs(x), p) + Math.pow(Math.abs(y), p), 1 / p);
      var rc = Math.min(r, 0.985), nz = Math.sqrt(1 - o.dome * rc * rc), len = Math.sqrt(x * x + y * y) || 1;
      var nxy = Math.sqrt(1 - nz * nz), nx = x / len * nxy, ny = y / len * nxy;
      var fres = Math.pow(1 - nz, 1.4);
      var d = thicknessAt(x, y, o) * (1 + 0.32 * fres);                    // liquid collects toward the rim
      lut(d, Math.max(nz, COSMIN), t);
      var side = sstep(-0.9, 0.9, -0.55 * nx - 0.65 * ny);                 // lit from the upper left
      var wx = Math.abs(nx + 0.34) - 0.11, wy = Math.abs(ny + 0.40) - 0.065;   // one soft window reflection
      var wd = Math.sqrt(Math.max(wx, 0) * Math.max(wx, 0) + Math.max(wy, 0) * Math.max(wy, 0)) + Math.min(Math.max(wx, wy), 0);
      var win = (1 - sstep(0.02, 0.06, wd)) * o.dome;
      var R, G, B;
      if (pearl) {
        // on a light icon: the film colour, normalised to full brightness, washes a near-white pearl
        var mx = Math.max(t[0], t[1], t[2], 1e-4), k = o.strength, sh = (1 - 0.22 * fres * (1 - side)) * (0.94 + 0.06 * side);
        R = (0.97 * (1 - k) + k * (0.30 + 0.70 * t[0] / mx)) * sh + 0.5 * win;
        G = (0.97 * (1 - k) + k * (0.30 + 0.70 * t[1] / mx)) * sh + 0.5 * win;
        B = (0.97 * (1 - k) + k * (0.30 + 0.70 * t[2] / mx)) * sh + 0.5 * win;
      } else {
        // on black: a bubble reflects little face-on and much more toward the rim, so the middle stays dark
        var env = 0.10 + 0.22 * side + 0.85 * fres * (0.4 + 0.6 * side) + 1.5 * win + 0.9 * sstep(0.90, 0.985, r);
        var e = env * o.strength * 1.15;
        R = 0.012 + t[0] * e; G = 0.012 + t[1] * e; B = 0.016 + t[2] * e;
      }
      var q = (j * size + ix) * 4;
      data[q] = 255 * oetf(R * o.light); data[q + 1] = 255 * oetf(G * o.light); data[q + 2] = 255 * oetf(B * o.light); data[q + 3] = 255;
    }
    return { size: size, data: data };
  }

  function toCanvas(size, opts) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    var r = render(size, opts), ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
    img.data.set(r.data); ctx.putImageData(img, 0, 0);
    return c;
  }
  var cache = {}, cacheKeys = [];
  function dataURL(size, opts) {
    var key = size + '|' + JSON.stringify(withDefaults(opts));
    if (!cache[key]) {
      cache[key] = toCanvas(size, opts).toDataURL('image/png'); cacheKeys.push(key);
      if (cacheKeys.length > 24) delete cache[cacheKeys.shift()];
    }
    return cache[key];
  }

  root.KitThinFilm = { colour: colour, reflectance: reflectance, thicknessAt: function (x, y, o) { return thicknessAt(x, y, withDefaults(o)); },
    render: render, toCanvas: toCanvas, dataURL: dataURL, defaults: DEFAULTS, wavelengths: LAM, _specToLin: specToLin };
})(typeof window !== 'undefined' ? window : globalThis);
