# Chart kit: how this works

**What it does.** You write a small block in a markdown note and a page that uses the kit turns it into a chart drawn
right in the page (an SVG picture), with no chart library and nothing loaded from the internet.

````
```chart
type: bar
title: Military spending 2025 ($ billion)
x: Country
y: $ billion
unit: B

Country	Spending
US	954
China (est.)	336
```
````

- `type:` is `bar`, `line`, `stacked` or `scatter`. `title:`, `x:`, `y:` and `unit:` are optional (`%` sticks to the
  number, any other unit gets a space: `954 B`).
- After one blank line comes the data: rows split by **tabs**, the first row naming the x column and each series. Or a
  JSON object: `{"labels": ["Mon", "Tue"], "series": [{"name": "Hours", "values": [1, 2.5]}]}`.
- Empty cells or `–` are gaps. Commas in numbers (`1,200`) are fine.

**What you see.** A title, a legend when there are 2 or more series, the chart, a line naming the axes, and a folded
**Table view** with the same numbers. Hover a bar or point (or Tab to it) for its values. Bars turn sideways when
there are more than 8 labels or a label is longer than 9 characters, so names like "Ukraine (est.)" fit; a very long
label wraps onto a second line instead of being cut. On a phone-width screen labels are 16px.

**When the block is wrong** (a missing `type:`, a word where a number goes, a row with too few cells), the chart is not
drawn: the block's text stays on the page with a red line under it saying what is wrong, so nothing silently vanishes.

**The pieces (what the click abstracts).**

| File | What it is |
|---|---|
| `charts.js` | The Day Board's chart code (`window.Charts`), copied as it is from `~/project_ideas/dashboard/static/charts.js`. It has the small helpers this kit uses: `niceStep` (round axis steps like 1, 2, 2.5, 5), `yAxis` (grid lines and labels), `legend`, `tableView`, `Tip`/`hoverTip` (the hover box), and `el`/`h` (make SVG and HTML elements). The Day Board's own charts (`catBars`, `stackCols`, `trend`, `dayGrid`, ...) are in it too. |
| `chartblock.js` | `KitChart.parse(text)` reads a block into `{type, title, x, y, unit, labels, series}` or throws an Error with a plain message. `KitChart.render(el, spec)` draws it. `KitChart.mountAll(root)` finds every `<pre><code class="language-chart">` under `root` (what markdown-it makes from a ```chart fence), puts a chart above it and hides the code. It redraws when the box width changes. |
| `chart-kit.css` | Colours (6 series colours in a fixed order), grid lines, label sizes, the hover box and the red error line. A page with `data-theme="dark"` on `<html>` gets the dark colours; light is the default. |

**By hand, without a viewer.** Link the three files in any page, render your markdown, then call
`KitChart.mountAll(document.getElementById('doc'))`. Or skip markdown: `KitChart.render(box, KitChart.parse(text))`.

**Where it is used.** The viewer core (`~/project_ideas/ui-kit/viewer/`, the Study viewer, Notes Reader and Readings
sites) serves these files at `/kit/chart-kit/` and calls `KitChart.mountAll` after each render. The Day Board still
loads its own copy of `charts.js`; switching it to this one is Miles's step.

**Tests.** `tests/chartkit_test.js` (parser, under jsc, part of `scripts/test`) and the viewer core's `charttest.py`
(the four charts in `~/presence_and_social_skills/reading/world-power.md` drawn in headless Chrome, nothing clipped,
an error block shown).
