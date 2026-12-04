# Archive Web App

## Frontend commands

The root is not a Node package; run frontend commands from `frontend/`. Use Node.js 18+ and `npm ci`.

| Command | Purpose |
|---|---|
| `npm start` | Eleventy dev server with incremental builds and Vite HMR |
| `npm run build` | Static build to `frontend/dist/` |
| `npm run lint` | ESLint |
| `npm run check-js-typing` | Type-check both JS projects |
| `npm test` | Run Jest tests |
| `npm test -- src/languages.test.js` | Run one test file |
| `npx prettier --check .` | Check formatting |

CI runs `lint` → `check-js-typing` → `build` → `test` → Prettier. The two Jest files are `src/languages.test.js` and `src/reduced-precision-date.test.js`.

## Project-specific constraints

- HTML templates use Liquid. The Eleventy input is `src/`; generated output is `dist/`.
- Eleventy loads `frontend/.env.local` via `dotenv`. To expose a variable to browser JS, add it to `vite.config.js`'s `define`; for Liquid templates, add it to `src/_data/links.js`.
- `vite.config.js` is passed explicitly to the Eleventy Vite plugin in `eleventy.config.cjs`; Vite does not load it automatically.
- Type checking uses separate configs: `jsconfig.json` for Node/CommonJS code (excludes `src/js/`) and `src/js/jsconfig.json` for browser modules (`vite/client` types). Run the package script to check both.
- ESLint requires the `sri sri guru gaurangau jayatah` block header on source files. Prettier plugins must stay ordered: `@shopify/prettier-plugin-liquid` before `prettier-plugin-tailwindcss`.
- `@11ty/eleventy-plugin-vite` is pinned to the patched `PureBhaktiArchive/eleventy-plugin-vite#patched` fork.

## Deployment

Firebase Hosting serves `frontend/dist/`. The deployment workflow deploys `main` to production; PRs labeled `preview` deploy to a Firebase preview channel and update the Algolia audio index.

Directus schema snapshots are in `directus/snapshots/`.
