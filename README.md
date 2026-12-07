# TabiHiroi

**TabiHiroi** ("travel pickings") is an offline-first, mobile-first PWA for collecting Japanese **manhole covers** and **stamps** during a trip. The user photographs each item with an in-app camera; photos, progress and the catalogue all live in the phone's **IndexedDB**.

- **Repository:** `tabi-hiroi`
- **Licence:** MIT
- **Languages:** English and French (Japanese names for items)
- **Sources:** `dev` branch; GitHub Actions deploys the build to the root of `main` (GitHub Pages)

## Stack

- Vite + React 18 + TypeScript (`.tsx`), strict mode
- `createHashRouter` (GitHub Pages has no server rewrites)
- `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`)
- Vitest + `@testing-library/react` + `@testing-library/user-event` + `jsdom` + `fake-indexeddb`
- ESLint 9 flat config
- `dexie` + `dexie-react-hooks` (IndexedDB)
- `zod` (catalogue/backup validation), `fflate` (ZIP backups)
- `i18next` + `react-i18next` (English, French)
- `maplibre-gl` + `pmtiles` + `@protomaps/basemaps` (map)
- `lucide-react` (icons)
- `@fontsource-variable/plus-jakarta-sans` (bundled font, works offline)

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start dev server at `http://localhost:5173/tabi-hiroi/` |
| `npm run build` | Typecheck + production build (`VITE_BASE=/tabi-hiroi/`) |
| `npm run preview` | Preview production build at same base |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm run test` / `npm run test:run` | Vitest |
| `npm run icons` | Regenerate PWA icons (`scripts/generate-icon3.mjs`) |

## Definition of done

`npm run lint && npm run typecheck && npm run test:run && npm run build` must all pass. No `any` without a comment, no `eslint-disable` without a reason, no failing or skipped tests. All user-visible strings go through i18n.

## Deployment

Sources live on `dev`. A GitHub Action (`.github/workflows/deploy.yml`) builds and publishes `dist/` to the root of `main` (GitHub Pages). Never commit build output to `dev`; never edit `main` by hand. Site URL: `https://<user>.github.io/tabi-hiroi/`.

`LICENSE`: MIT.
