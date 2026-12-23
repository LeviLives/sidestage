# Road signs (Ontario)

**What it is.** 33 Ontario road signs (HOV "Do Not Cross" added 1.14.2) and traffic-light states as plain SVG, drawn in code. First built for the
driving-school G1 prep (`~/driving-site/prep/signs.js`, the source of truth; this folder holds a copy).

**Use it.** Load `signs.js`, then `KIT.sign('stop')` returns an `<svg>` string (100 x 100 viewBox) you can put in any
page. `KIT.names()` lists every name. `KIT.src('stop')` gives the handbook picture and page it was matched to.
`KIT.parts` exposes the frames (octagon, diamond, yield triangle, regulatory rectangle, work-zone square), the symbols
(prohibition ring, arrowheads, walking person, signal lenses) and the colours, so new signs reuse them.

**How it was matched.** For each sign, the picture on the Official MTO Driver's Handbook "Signs" and "Traffic lights"
pages on ontario.ca was viewed zoomed in. Shape and aspect come from the standard geometry (regular octagon,
equilateral triangles, square diamonds, 0.8 and 3:1 rectangles); border, symbol position and text size were set by
eye against the picture. The handbook pictures are not stored here. `~/driving-site/prep/shots/signs-compare.html`
shows each handbook picture (loaded from ontario.ca) next to ours.

**By hand.** Open `index.html` in a browser to see every sign. To add one, write a function in `SIGNS` that joins a
frame from `SHAPE` and symbols from `SYM`, add its label to `LABEL` and its handbook picture to `SRC`.

**Limits.** The fonts are system condensed fonts squeezed with `textLength`, not the official Highway Gothic / Clearview
faces. Colours are close to the handbook pictures, not measured from the retroreflective sheeting specs.
