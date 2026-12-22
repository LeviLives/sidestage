# How the road kit works

The road kit draws roads from above at real proportions: asphalt, paved shoulders, gravel, and the paint on top. Every
part is a filled shape measured in metres, so a lane is 3.5 m wide next to 0.15 m paint, and a broken line is 3 m of
paint and 6 m of gap. It replaces the old way (a thick dark stroke with a thin yellow dashed stroke on top), which Levi
said looked like a ballpoint pen drawing (12-21, "不伦不类").

Open `components/road/index.html` to see every piece. It was made for the driving site's Draft A (hero road under the
car, the four-stops road, the intersection in the G1 band), and the G1 diagrams can use it next.

## What a call does

- `KitRoad.road({...})` walks the centre line (straight runs and circular curves, or a smooth curve through points),
  then draws bands at fixed distances to its left and right: gravel, shoulder, asphalt, then the white and yellow
  paint. Broken lines are cut along each line's own length, so dashes stay 3 m on a curve.
- `KitRoad.intersection({...})` draws a four-way crossing: the asphalt outline with rounded curb corners, then each arm's
  centre line, lane lines, two parallel crosswalk lines (or zebra bars) and a stop line on the side where traffic
  arrives (the right side, as in Ontario).
- `KitRoad.svg(piece, {pad, title, rotate})` wraps a piece in one `<svg>` whose viewBox is in metres.
- `KitRoad.mount(box, build)` draws into a box at its size and again when the box resizes. It tells `build` how many
  screen pixels one metre gets, and paint thinner than 1 px is widened to 1 px (`minPx`) so lines don't vanish on
  phones. That is the only place the drawing leaves true proportion.

Nothing is saved or sent. It only returns SVG text.

## The same steps by hand

1. Pick the centre line in metres, for example 30 m straight, then a right curve of radius 80 m through 25 degrees.
2. For each point on it, find the direction of travel and the line at right angles to it.
3. Step out sideways by 3.5 m per lane, 1 m of shoulder and so on, and join those points into closed outlines.
4. Fill them darkest first (gravel, shoulder, asphalt), then the paint bands, which are 0.15 m wide.
5. For a broken line, walk along the paint line and keep 3 m, skip 6 m.

## Where the numbers come from

- First-hand, the MTO Driver's Handbook (ontario.ca, read 12-21): yellow lines separate traffic going opposite ways,
  white lines separate traffic going the same way, a broken line at your left means you may pass, a stop line is a
  single white line across the road, a crosswalk is two parallel white lines.
- From the brief and common Ontario practice, not checked first-hand: lanes 3.5 to 3.75 m, broken lines 3 m paint and
  6 m gap, paint 10 to 15 cm, stop lines about 40 cm. The Ontario Traffic Manual Book 11 (pavement markings) is the
  source to check these against next.

## What each piece is

- `road.js` the drawing code and the defaults (top of the file lists every option).
- `index.html` the gallery page.
- `tests/road_test.js` checks lengths, widths, dash counts, curve end points, the paint minimum and that every option
  draws (run with `scripts/test`).
