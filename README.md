# Arabinda Saha Portfolio

[Live site](https://arabinda07.github.io/) · Data Analyst & BI Consultant, India.

This is the Phase 1 and 2 migration of the existing homepage. **Wait for Arabinda’s references before starting the Phase 3 redesign.** Keep the current About, Experience, Work and Contact sections in their existing order until then.

## Development

Use Node 24 and npm. From a fresh checkout run `npm ci`. If Chrome is unavailable, run `npx playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Compile CSS and serve Astro at http://127.0.0.1:5173 |
| `npm run build:css` | Regenerate public/styles.css after editing styles.src.css |
| `npm run check` | Check Astro and TypeScript |
| `npm run build` | Generate the static site in dist/ |
| `npm run preview` | Serve the last build at http://127.0.0.1:4173 |
| `npm run ds:audit` | Check design tokens and theme metadata after building |
| `npm run test:smoke` | Build and run Playwright against a fresh preview on port 4173 |

Stop any manual preview before running the tests.

## Editing

- `src/pages/index.astro` owns the head, shared navigation and page structure. The section templates live in `src/components/`. ResumeLink.tsx renders with React at build time. It ships no client-side React runtime.
- `src/interactions.js` supplies the existing theme, navigation, tabs, gallery, validation and EmailJS behavior. Retain the direct email fallback.
- `styles.src.css` is the stylesheet source. Keep the design guidance in DESIGN.md and content rules in PRODUCT.md aligned with public changes.
- `public/` contains the files copied to the site root, including the résumé, optimized work photos, manifest and search files. Keep original artwork in `assets/`. Run `python scripts/generate_web_assets.py` with Pillow to regenerate the profile images, icons and social cards.
- Coordinate positioning and URL changes across the page head, src/data/structured.json, astro.config.mjs, public/llms.txt, public/profile.md, public/okf/, sitemap, robots, résumé and tests.

## Publishing and rollback

The Pages source must change from **Deploy from a branch** to **GitHub Actions** before merging this migration into master. Branch-root publishing cannot serve the Astro source. The workflow checks pull requests and uploads only dist/ for successful master builds. A manual run on master can repeat a deployment.

The pre-migration master commit is `3ad244a85af35684a8721f45e1372bdd53abf126`. For rollback after cutover, restore that tree on a recovery branch and publish its root with the previous Pages configuration. For later Astro releases, redeploy the last known good Astro build. Never publish the repository root as an Astro build artifact.
