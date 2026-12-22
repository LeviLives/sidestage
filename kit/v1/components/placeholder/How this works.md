# How the photo placeholders work

A photo placeholder is a box that stands in for a photo nobody has taken yet. Instead of a grey box or a generated
picture, it shows a simple line drawing of what belongs there (a face, two people in the front seats, a car from the
side, a QR code), the shape of the photo (4:5, 16:9 and so on), a note saying exactly which photo, and a How to shoot
button. When the real photo is ready, it replaces the box.

Open `components/placeholder/index.html` to see every kind, every ratio, three sizes and the options. The kit gallery
shows it under Photo placeholders (`gallery/index.html#tab=elements&item=placeholder`).

## What a click does

- **How to shoot** opens a sheet over the page: what goes here, the angle, the framing, the light, safety or privacy
  notes where they matter, the size to export, a few ways to shoot it, and the habits for every photo (wipe the lens,
  1x or 2x, lock focus, no flash or beauty filter). For files such as a logo or a QR code the button says What to send.
- **Close** (or Esc, written on the button) closes the sheet. Clicking outside it closes it too.
- Nothing is saved or sent. The placeholder is only a picture and a note.

## The same steps by hand

1. Put a box where the photo goes: `<div data-ph="upper-body" data-ph-ratio="4:5" data-ph-note="..."></div>`.
2. Link `placeholder.css` and `placeholder.js` from the kit (from `kit/v1/components/placeholder/` on a synced site).
3. When the script loads it finds every `data-ph` box and fills it: it sets the box's shape with CSS `aspect-ratio`,
   draws the picture as inline SVG, and writes the label, ratio chip, note and button.
4. To do it from your own code, call `Kit.placeholder(box, {kind, ratio, note})`.
5. When the photo arrives, replace the whole box with `<img src="..." alt="..." style="aspect-ratio: 4/5">` (the ratio
   chip says which), cropped to that shape.

## What each piece is

- `placeholder.js` holds the drawings (`ART`), what each kind is and how to shoot it (`KINDS`, in English and Chinese),
  and the function that fills a box. The drawings are made of the icon kit's shapes (its person and car) and the
  same marker-ink wobble filter, drawn in a 160 by 120 box so they scale to any size.
- `placeholder.css` is the look: graph-paper background, a dashed marker border with uneven corners, sticker-style
  chips, and the colours. Every colour is a `--ph-*` value that falls back to the kit's look, so a page with its own
  colours (the driving site) sets the `--ph-*` values and keeps the drawings.
- **Sizes.** The box is a CSS container. Under about 380 px wide the note moves above the button, under 200 px the button
  hides, under 130 px only the drawing and ratio stay. Over 560 px the text grows.
- **Options.** `safe: 'left'` hatches 40% of the box where a headline will sit; `thirds: true` draws the rule-of-thirds
  lines; `tint` picks a background colour; `lang: 'pair'` writes Chinese and English side by side for pages that show
  one at a time; `keep: '.tbc'` keeps the page's own tags (the driving site's yellow 待确认) on the label.
- The car and portrait tips come from `~/project_ideas/photo-grade/Shooting guide - parents in the car.md`.
- `tests/placeholder_test.js` checks that every kind has both languages, a ratio, ways to shoot it and a drawing.
