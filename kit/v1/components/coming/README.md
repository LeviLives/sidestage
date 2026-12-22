# Features to come (shared component, kit 1.9.0)

A short list of what an app or viewer still has coming, read from one plain markdown file that sessions and Levi can
edit without code. One level deep: a box of labels (5 words or fewer) that scrolls inside itself. Click a label for a
floating window with the details, who owns it, its status and the date it was asked for. "Open the plan" is the
primary action at the bottom right; Close (Esc) sits to its left. Done items fold under "Done". From viewer-unify
plan section 6 (`~/project_ideas/ui-kit/plans/viewer-unify.md`).

## The list file

```
# Features to come: Day Board          <- anything not starting with "- [" is ignored
- [ ] Apple Photos import | Miles | queued | Details: Reads each photo's time and GPS ... | asked: 2026-12-21
- [x] Photos layer room | Miles | done | Details: ... | asked: 2026-12-21 | plan: /docs/photos-plan.md
```

Fields, split by `|`: label, owner, status (`held`, `queued`, `building`, `done`; `- [x]` also means done), then
`Details:`, and optional `asked: YYYY-MM-DD` and `plan: ADDRESS`. A label over 5 words is cut to 5 with "…" (the window
shows it whole) and reported as a problem.

## Use it

```html
<link rel="stylesheet" href="/kit/v1/components/coming/coming.css">
<script src="/kit/v1/components/kit.js"></script>
<script src="/kit/v1/components/coming/coming.js"></script>
<div id="coming"></div>
<script>
  Kit.coming(document.getElementById('coming'), { src: '/features-to-come.md', plan: '/plan.md', height: 300 })
    .then(r => r.problems.length && console.warn(r.problems));
</script>
```

Options: `src` (an address on the page's own server) or `text` (the markdown), `plan` (default address for "Open the
plan"; an item's `plan:` wins; with neither the button is shown disabled), `title`, `height`. `KitComing.parse(text)`
returns `{items, done, problems}` without a page.

## Seed lists

`seeds/viewers.md` (the doc viewers, Ollie's held items) and `seeds/dayboard.md` (the Day Board's photo imports, Miles).
Owners copy them next to their app and own them from then on. The viewer core reads its list from `site.json`
`coming`; the Day Board can read `seeds/dayboard.md`'s copy in place of `features-to-come.json`.

Demo: `index.html` in this folder. Tests: `tests/coming_test.js` (jsc, in `scripts/test`).

## Same steps by hand

Open the markdown file and read the lines; each `- [ ]` line is one item, split at the `|` signs. The component only
does that split, shows the labels, and opens the window when you click one.
