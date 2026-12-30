# Arabinda Saha Portfolio

[Live site](https://arabinda07.github.io/) · Data Analyst & BI Consultant, India.

Home, Work, Writing and Shelf are built with Astro. The design is described in DESIGN.md and the content rules in PRODUCT.md.

## Development

Use Node 24 and npm. From a fresh checkout run `npm ci`. If Chrome is unavailable, run `npx playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve Astro at http://127.0.0.1:5173 |
| `npm run art` | Redraw all four pixel art models into public/art |
| `python scripts/generate_web_assets.py` | Rebuild the portraits, lamp icons and share images with Pillow and WOFF2 font support |
| `npm run check` | Check Astro and TypeScript |
| `npm run build` | Generate the static site in dist/ |
| `npm run preview` | Serve the last build at http://127.0.0.1:4173 |
| `npm run test:smoke` | Build and run Playwright against a fresh preview on port 4173 |

Stop any manual preview before running the tests.

## Editing

- `src/layouts/Page.astro` holds the head, name, photo fan, navigation, contact links and model. `src/pages/` holds the text of each page.
- `src/components/Photo.astro` picks the right size of a work photo.
- Shelf uses public title and detail pairs in `src/data/films.json`, `series.json` and `books.json`. Edit the three groupings in `src/pages/shelf.astro`. The build checks each selection against its list. Keep private catalogs, file paths and notes out of these files.
- `src/scripts/still.js` plays the models and `src/scripts/page.js` runs the clock, theme, Pause and photo fan.
- `src/styles.css` is the only stylesheet.
- The photos in the fan are stand-ins: replace the `photos` list in Page.astro. The résumé is `public/assets/resume.pdf`.
- `public/` contains the files copied to the site root, including the résumé, optimized work photos, manifest and search files. Keep original artwork in `assets/`.
- Each page's `art` selects its night scene and its `-og.png` and `-x.png` previews. Update `shareAlt` with the artwork. After changing the models or fonts, regenerate the web assets. The generator also exports the lamp as `assets/brand-source.svg` and refreshes the original Home preview URLs for older links.
- Coordinate positioning and URL changes across the page head, src/data/structured.json, astro.config.mjs, public/llms.txt, public/profile.md, public/okf/, sitemap, robots, résumé and tests.

## Publishing and rollback

The Pages source must change from **Deploy from a branch** to **GitHub Actions** before merging this migration into master. Branch-root publishing cannot serve the Astro source. The workflow checks pull requests and uploads only dist/ for successful master builds. A manual run on master can repeat a deployment.

The pre-migration master commit is `3ad244a85af35684a8721f45e1372bdd53abf126`. For rollback after cutover, restore that tree on a recovery branch and publish its root with the previous Pages configuration. For later Astro releases, redeploy the last known good Astro build. Never publish the repository root as an Astro build artifact.
