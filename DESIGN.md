---
name: Arabinda Saha Portfolio
description: Quiet text pages, each with one pixel art model.
---

# Design: Arabinda Saha Portfolio

## Overview

Four pages, Home, Work, Writing and Shelf. Each page pairs text with one small pixel art model of a real or imagined place. Everything else stays quiet.

- One text size (15.5 px). Weight and colour do the ranking.
- Links are never underlined. They are darker and heavier than the text around them.
- Experience and projects are folders made of native `details`, so they open without script. Each folder has one short branch line to its rows. Lines never join folders to each other or run beside open content.
- Contact links are outline icons with 44 px targets. Their names show on hover and focus.
- Taps show the site's own pressed look (accent text, soft row, slight shrink), never the browser's flash. The focus ring is for keyboards only.
- Nothing moves unless asked: tabs, captions and buttons keep their place, a clicked row stays under the pointer when it closes, and fallback fonts match the web fonts' size.
- No scroll reveals, no full-width scenes, no cards.

## Colours

Set as custom properties at the top of `src/styles.css`. Text, strong, quiet and accent all reach 4.5:1 on the background in both themes, and a test checks it.

| Token | Day | Night |
| --- | --- | --- |
| `--bg` | #fafbfb | #1a1c1f |
| `--text` | #646b71 | #9ba1a6 |
| `--strong` | #171b1e | #f3f4f4 |
| `--quiet` | #6d757b | #8b9297 |
| `--accent` | #23659f | #82b8e8 |

## Typography

Inter for text, Tiro Bangla for the name and the navigation. Both are served from `src/fonts`; their licences are beside them.

## The models

Each is a slice of a larger world. Home shows the Durgapur Barrage. Work imagines launch day at the Stellar Space Quiz. Writing has a desk with a blank notebook. Shelf has a reading corner with a television and a green armchair.

- Drawn by `durgapur.mjs`, `launch.mjs`, `desk.mjs` and `shelf.mjs` in `scripts/art` into `public/art`. Run `npm run art` after changing one.
- One art pixel is a whole number of screen pixels. `--x --y --w --h` in `src/styles.css` say where the block sits on its canvas, and `--s` is its scale. Update them if the block changes size.
- At most about 540 x 430 px. Judge them at that size first and enlarged second: the hero must still read when blurred.
- At 1280 × 560 px and above, the model stays beside the text in a 528 px column. Its ground sits at the lower of the two y values `100vh - 128px` and `55vh + 200px`. At 2× the desk sits 16 px higher. Keep the optical offsets with the models, including the room's moving layer.
- Leave 12 px to the description, two 24 px lines for the description or Shelf selection, then a 44 px row for the clock, theme and optional playback control. Keep the final space empty on static pages.
- In the stacked layout the model follows the text, except on Shelf where it stays above the index. Clip the flight inside the footer so it clears the contact links.
- `src/scripts/still.js` plays the motion. With reduced motion or no script, the still picture stays.

## Motion

Small and rare. The photo fan has a slight bounce. The rocket leaves after about 45 seconds, then 90 to 150 seconds after each launch ends. Pause stops everything.

On Shelf, selecting a film or series changes the TV picture. Selecting a book opens it on the chair. Keyboard input and reduced motion skip the transition. The index works without JavaScript.
