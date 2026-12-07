# AGENTS.md — TabiHiroi

**TabiHiroi** ("travel pickings") is an offline-first, mobile-first PWA for collecting Japanese **manhole covers** and **stamps** during a trip.
The user photographs each item with an in-app camera; photos, progress and the catalogue all live in the phone's **IndexedDB**.
Repository: `tabi-hiroi`. Licence: **MIT**. Languages: **English and French** (Japanese names for items). Sources live on the `dev` branch; a GitHub Action deploys the build to the root of `main` (GitHub Pages, section 10).

Design: screenshots are in `docs/design/`, the written spec and the full CSS are in section 6, and the live artboards are at https://claude.ai/artifact/D9ftJupcWFR22VU84Tqp3t. All colours and styling come from that design; do not invent a new look.
Where this file and a screenshot disagree, **this file wins**.

---

## 1. Stack (do not substitute without asking)

- **npm** (no yarn/pnpm), Node 20+
- **Vite** + **React 18** + **TypeScript** (`.tsx`), strict mode
- **vite-plugin-pwa** (Workbox `generateSW`, `registerType: 'autoUpdate'`)
- **Vitest** + `@testing-library/react` + `@testing-library/user-event` + `jsdom` + `fake-indexeddb`
- **ESLint 9 flat config**: `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-plugin-jsx-a11y`
- `react-router-dom` with **`createHashRouter`** (GitHub Pages has no server rewrites)
- `dexie` (IndexedDB) + `dexie-react-hooks`
- `zod` (validate the remote catalogue JSON and imported backups)
- `fflate` (ZIP for backups and "export all photos")
- `i18next` + `react-i18next` (English, French)
- **`maplibre-gl` + `pmtiles` + `@protomaps/basemaps`** for the map (section 7)
- **`lucide-react`** for every icon. No other icon library; no hand-drawn inline icon SVG except artwork and the logo
- **Plus Jakarta Sans** via `@fontsource-variable/plus-jakarta-sans` (bundled, works offline)
- Plain CSS: `tokens.css`, `global.css`, `components.css` (section 6) + CSS Modules for feature styles. **No Tailwind, no UI kit.**
- `@vitejs/plugin-basic-ssl` (dev only; the camera and geolocation need HTTPS on a phone)

### Bootstrap

```bash
npm create vite@latest . -- --template react-ts
npm i react-router-dom dexie dexie-react-hooks zod fflate i18next react-i18next \
  maplibre-gl pmtiles @protomaps/basemaps lucide-react @fontsource-variable/plus-jakarta-sans
npm i -D vite-plugin-pwa @vitejs/plugin-basic-ssl vitest jsdom \
  @testing-library/react @testing-library/user-event @testing-library/jest-dom \
  fake-indexeddb eslint @eslint/js typescript-eslint globals \
  eslint-plugin-react-hooks eslint-plugin-react-refresh eslint-plugin-jsx-a11y
```

### Scripts (add to `package.json`)

```json
"dev": "vite --host",
"build": "tsc -b && vite build",
"preview": "vite preview --host",
"lint": "eslint .",
"typecheck": "tsc -b --noEmit",
"test": "vitest",
"test:run": "vitest run"
```

### Definition of done for every task

`npm run lint && npm run typecheck && npm run test:run && npm run build` must all pass.
No `any` without a comment, no `eslint-disable` without a reason, no failing or skipped tests.
All user-visible strings go through i18n (section 8.4); no hardcoded English or French in components.

---

## 2. Project structure

```
src/
  app/            router.tsx, App.tsx, TabBar, pwa registration, i18n init
  features/
    home/         HomeScreen
    manholes/     ManholeListScreen, ManholeDetailScreen, ManholeCollectedScreen
    stamps/       StampsOverviewScreen, MultiStampListScreen, SingleStampListScreen,
                  StampDetailScreen (multi), SingleStampDetailScreen, StampCompletedScreen
    scan/         NearbyPickerScreen, ScanScreen (camera), PhotoReviewScreen, useCamera.ts, nearby.ts
    map/          MapScreen, useMapLibre.ts, itemsGeoJson.ts, mapStyle.ts, MapPreviewCard
    filter/       FilterSheet
    tips/         TipsFlow (3 tips)
    profile/      ProfileScreen, BackupSection, LanguageSection, CatalogueSection
  components/     Icon re-exports (only the lucide icons in use), Button, IconButton, SearchField, ProgressBar,
                  RainbowBar, ColorDots, TimelineItem, Pill, Sheet, Silhouette, StampArt, ManholeArt, Logo, PhotoThumb
  data/           seed-catalogue.json (first-run seed), prefectures.ts (47, en/fr/ja, JIS code)
  db/             db.ts (Dexie schema), repositories
  domain/         rules.ts (collection rules), search.ts, geo.ts, types.ts
  services/       catalogueSync.ts, photoPipeline.ts, overlay/ (composeOverlay.ts, layout.ts, landscape.ts),
                  backup.ts, fileSave.ts, i18n resources in locales/{en,fr}.json
  styles/         tokens.css, global.css, components.css (section 6.4)
  assets/         logo.svg (placeholder mark, see section 6.2)
  test/           setup.ts (jest-dom, fake-indexeddb/auto, mocks)
public/           icons (192, 512, maskable), favicon, .nojekyll, map/japan.pmtiles (gitignored locally if >50MB, see section 7)
docs/design/      reference screenshots
.github/          deployment workflow (already present, see section 10)
LICENSE           MIT
```

Features never import from each other; share through `components/`, `domain/`, `db/`, `services/`.

---

## 3. Domain model

```ts
type Lang = 'en' | 'fr';
type StampColor = 'red' | 'yellow' | 'green' | 'blue' | 'purple';
interface LatLng { lat: number; lng: number }              // WGS84

interface LocalizedText { en?: string; fr?: string; ja?: string; jaKana?: string }  // at least one key present

interface ItemBase {
  id: string;
  names: LocalizedText;            // display = names[lang] ?? names.en ?? names.ja ?? any
  prefectureCode: string;          // JIS '01'..'47' -> src/data/prefectures.ts
  city: LocalizedText;
  postalCode?: string;             // stored as 7 digits without hyphen ('5420076')
  location: LatLng;
  description: LocalizedText;
  retired?: boolean;               // removed upstream; kept if the user has a capture
}
interface ManholeCover extends ItemBase { kind: 'manhole'; anecdote?: LocalizedText }
interface SingleColorStamp extends ItemBase { kind: 'stamp-single'; funFact?: LocalizedText; ink: string }
interface MultiColorStamp extends ItemBase { kind: 'stamp-multi'; funFact?: LocalizedText; colors: StampColor[] } // 2-5
type Item = ManholeCover | SingleColorStamp | MultiColorStamp;

interface Capture {                // one row per photo
  key: string;                     // `manhole:<id>` | `stamp:<id>` (single) | `stamp:<id>:<color>` (multi)
  itemId: string; color?: StampColor;
  takenAt: string;                 // ISO
  fullBlob: Blob;                  // the ONLY image with the overlay; JPEG, long edge <= 1600px; used for export and backup
  displayBlob: Blob;               // clean photo (no overlay), 1024px, detail screens
  thumbBlob: Blob;                 // clean square crop of the subject (no overlay), 320px, lists/Home/map/nearby
  width: number; height: number;
}
```

IndexedDB (Dexie) tables: `items` (indexes `id`, `kind`, `prefectureCode`, `postalCode`; plus precomputed `searchText`), `captures` (`key`, `itemId`, `takenAt`), `meta` (`key` -> value: `lang`, `tipsSeen`, `catalogueVersion`, `catalogueEtag`, `catalogueCheckedAt`, `schemaVersion`).
Bump the Dexie version with an upgrade function for every schema change.

**Collection rules (core logic, unit-test all of it):**

- Manhole: collected <=> 1 capture.
- Single-color stamp: collected <=> **exactly one photo** (`stamp:<id>`).
- Multi-color stamp: **one photo per color**. Progress = captured colors / `colors.length` (`3 / 5`). Any order. Status `not_started` / `in_progress` / `completed`.
  Completed <=> every color has a capture, which triggers `StampCompletedScreen`.
- Retaking replaces the capture for that key. A new manhole capture opens `ManholeCollectedScreen`.
- Overall progress (Home ring) = (collected manholes + completed stamps) / (all non-retired items). A multi-color stamp counts once.
- All counters (`64 / 150`, `87 / 200`, `47 / 120`, `40 / 80`) are derived from DB queries, never hardcoded or stored.

---

## 4. Photos: capture, review, overlay, storage, export

**Nothing is written to the phone gallery and no dialog appears when a photo is taken.** Everything is stored in IndexedDB; the user exports when they want (4.5).

### 4.1 Entry points (the scanner always has a target)

- From a target: `/scan/manhole/:id`, `/scan/stamp/:id` (single), `/scan/stamp/:id/:color` (multi, from a tapped colour row).
- From navigation (tab-bar Scan button) -> `/scan` **Nearby picker**:
  1. One-shot `navigator.geolocation.getCurrentPosition` (timeout 10 s) when the screen opens.
  2. Compute the **5 nearest items** (manholes and stamps, haversine, `domain/geo.ts`) within `NEARBY_RADIUS_M = 2000` (constant). Show distance and status.
  3. The user picks the right one (multi-color stamp -> choose a remaining colour first) -> camera.
  4. **"None of these, go back"** button -> Home (`/`). Same button when location is denied/unavailable or nothing is in range.

### 4.2 Camera and review

1. `getUserMedia({ video: { facingMode: { ideal: 'environment' } } })`; shutter draws the frame to a canvas. If permission is denied or unsupported, fall back to `<input type="file" accept="image/*" capture="environment">`.
2. After the shutter the app composes the overlay (4.3) and opens **`/scan/review`** showing the result with **Retake** and **Validate**.
3. **Retake** discards the photo and returns to the camera. **Validate** writes the capture to IndexedDB and navigates to the Completed / Collected screen. No other prompt anywhere in this flow.
4. The "Auto-detect" switch from the design is out of scope: render it disabled with "Coming soon".

### 4.3 Overlay baked into the photo (`services/overlay/`)

**The overlay exists only on the full image (`fullBlob`) that is exported. Thumbnails and the detail photo never carry it; they show the manhole or stamp alone.**
Composed on a canvas at capture time (wait for `document.fonts.load` of Plus Jakarta Sans first). The Photo Review screen previews this composed full image. The subject area in the middle stays clear. See the **Photo Overlay Spec** artboard.
All geometry is relative to the photo width `W` and height `H` (portrait 3:4); `overlayLayout(W, H)` returns these rectangles so it can be unit-tested, and the drawing code only consumes it.

| Part | Geometry (fractions of W / H) | Style (tokens) |
|---|---|---|
| Outer frame | inset 3% W, stroke 1% W, radius 6% W | `--ov-frame-outer` |
| Inner line | inset 5% W, stroke 0.5% W, radius 4.3% W | `--ov-frame-inner` |
| Sakura (x4) | centres 10% / 90% W at 7.5% H and 92.5% H, petal radius 2.3% W (bottom pair 2%) | `--ov-sakura`, `--ov-sakura-edge`, centre `--pink` |
| Landscape band | x 5%-95% W, y 80.5%-96% H (clipped to the inner frame) | fill `--ov-band` at 86% opacity, ground strip `--ov-band-ground` |
| Band scenery | sun at (29% W, 87.5% H) r 4.3% W; Mt. Fuji base 33%-67% W, peak 50% W at 83.5% H with a white cap; torii at 11%-23% W; two white clouds | `--ov-sun`, `--ov-fuji`, `--ov-torii` |
| Label chip | x 8.7% W, y 6.5% H, w 57% W, h 13.5% H, radius 4% W | `--ov-chip` |
| Chip text | name 4.2% W bold `--pink`; Japanese name 3.3% W `--text`; "Prefecture, City · date" 2.8% W `--muted` | Plus Jakarta Sans + system CJK fallback |
| App mark | logo square 6% W at x 70.7% W, y 89% H; wordmark "TabiHiroi" 3.2% W bold, right of it | `--pink`, `Logo` |
| Subject | centred; a manhole fills about 67% W with its centre at 47.5% H | none |

- Draw order: photo, frame lines, band, sakura, chip, app mark.
- Item name uses the UI language; the Japanese name is drawn only when the item has one. Date uses `Intl` in the UI language.
- Japanese text relies on the system CJK fallback font; do not bundle a CJK font.
- Landscape and sakura are inline SVG strings in `landscape.ts` (drawn through an `Image` with a data URL) so they scale with the photo.

### 4.4 Storage and downsampling

- On Validate, `photoPipeline.ts` starts from the **clean** captured canvas (no overlay) and produces three JPEGs stored in one `captures` row:
  1. `thumbBlob`: a **square crop centred on the subject** (the manhole/stamp is centred, about 67% of the width), resized to 320px, quality 0.8. **No overlay.**
  2. `displayBlob`: the full clean photo (3:4) resized to a 1024px long edge, quality 0.82. **No overlay.**
  3. `fullBlob`: the clean photo with the overlay composed (section 4.3), long edge <= 1600px, quality 0.82. **Overlay only here.**
- **Lists, Home, Nearby picker, stamp colour rows and map previews use `thumbBlob` only. Detail screens use `displayBlob`. `fullBlob` is only read for Export photo, Export all photos and backups.** Never decode `fullBlob` in the UI except in the review preview.
- Create object URLs with a `useObjectUrl(blob)` hook and revoke them on unmount. Virtualise or lazy-render long lists.
- Call `navigator.storage.persist()` on first capture. Profile shows `navigator.storage.estimate()` usage.
- Check the real size of `fullBlob` on a few photos; the target is under about 500 KB each. Lower the quality or size if it is larger.

### 4.5 Export and file saving (`services/fileSave.ts`)

One function: `saveFile(blob, suggestedName, mime)`, trying in order:
1. `window.showSaveFilePicker` (Chromium: the user chooses the destination).
2. `navigator.canShare({ files })` + `navigator.share` (iOS/Android share sheet, "Save to Files").
3. `<a download>` fallback.

Be honest in the UI copy: browsers without the file picker save via the share sheet or the downloads folder.
Exports offered:
- **Export photo** button on every collected item's detail screen (single JPEG, `fullBlob`, i.e. the version with the overlay, name `tabihiroi_<id>[_<color>].jpg`).
- **Export all photos** in Profile (ZIP of `fullBlob`s, via `fflate`).
- **Export backup** / **Import backup** (section 8.3).

---

## 5. Screens and routes (hash router; shown without the `#`)

| Route | Screen | Design artboard |
|---|---|---|
| `/` | Home | Home |
| `/manholes` | Manhole grid, search, filter | Manhole Covers |
| `/manholes/:id` | Manhole detail (+ Export photo, View on Map) | Manhole Detail |
| `/manholes/:id/collected` | Manhole Collected | Manhole Collected |
| `/stamps` | Stamps overview | Stamps Overview |
| `/stamps/multi`, `/stamps/single` | Timeline lists | Multi-color / Single-color Stamps |
| `/stamps/multi/:id` | Colour timeline detail | Stamp Progress |
| `/stamps/single/:id` | Single stamp detail | Single Stamp Detail |
| `/stamps/:id/completed` | Stamp Completed | Stamp Completed |
| `/scan` | Nearby picker (+ Nothing nearby state) | Nearby Picker, Nothing Nearby / No Location |
| `/scan/stamp/:id/color` | Colour chooser sheet (multi-color stamps) | Choose Stamp Color |
| `/scan/manhole/:id`, `/scan/stamp/:id`, `/scan/stamp/:id/:color` | Camera | Scan |
| `/scan/review` | Photo review (Retake / Validate) | Photo Review (+ Photo Overlay Spec) |
| `/map` | Map, accepts `?focus=manhole:<id>` / `?focus=stamp:<id>` (inside the hash) | Map |
| `/profile` | Language, backup, catalogue, tips, about | Profile |
| `/tips/1..3` | First-launch tips with **Next tip** (last: "Start collecting"), dots, Skip | tips artboards |

- Tips show once on first launch (`meta.tipsSeen`) and can be replayed from Profile.
- Tab bar: Home, Map, **Scan (centre, raised)**, Collection, Profile. "Collection" is active on manhole and stamp screens.
- Stamp Completed and Manhole Collected share one `CompletionCard` component.
- Filter sheet: status (All / In Progress / Completed / Not Started), prefecture, colours (multi-color stamps only), live result count.
- **Search** (manhole and stamp lists, section 8.2) and the prefecture list (sorted alphabetically in the current language, `Intl.Collator`).

---

## 6. Design reference and CSS

### 6.1 Reference images (in this repo, `docs/design/`)

| File | Shows |
|---|---|
| `01-home-manholes-stamps.png` | Home, Manhole grid, Manhole detail, Stamps list |
| `02-stamps-multi-single-scan.png` | Stamps overview, Multi-color list, Stamp progress, Single-color list, Single stamp detail, About collection, How to scan, Camera |
| `03-stamp-timeline-filter-completed.png` | Stamp timeline list, Stamp progress, full stamp view, How it works, Filter sheet, Stamp Completed |

Live artboards, 30 screens (private link, the owner can export screenshots): https://claude.ai/artifact/D9ftJupcWFR22VU84Tqp3t
They are the source of truth for layout. Prototype links: Home (scan button) -> Nearby Picker -> Scan -> Photo Review -> Manhole Collected; Retake goes back to Scan; "None of these" goes to Home.
Artboard names: Home, Manhole Covers, Manhole Detail, Stamp Progress, Stamps Overview, Multi-color Stamps, Single-color Stamps, Scan, Filter, Stamp Completed, How stamp collection works, How to Scan, How to Scan a Manhole,
Manhole Collected, Nearby Picker, Choose Stamp Color, Nothing Nearby / No Location, Photo Review, Photo Overlay Spec, Profile, Map, Single Stamp Detail.
**Where the screenshots and the spec below disagree, the spec below wins.**

### 6.2 Global rules

- Canvas is a 390 x 844 phone; `#root` is capped at 480px and centred. Screen padding 20px, top inset 56px (+ safe area).
- Font **Plus Jakarta Sans** (variable, 400-800) via `@fontsource-variable/plus-jakarta-sans`; `import '@fontsource-variable/plus-jakarta-sans'` once in `main.tsx`. The artboards use the same font. Body 14px. Muted text `--muted`. Cards white, 18px radius, soft shadow.
- Primary action = pink gradient pill button, 54px high. Secondary = grey pill. Selected chip = soft pink fill, pink text.
- Collected = pink round check badge (26px). Not collected = grey ring badge (same size).
- **Art rule**: an uncollected item shows a flat grey **silhouette placeholder** (`.silhouette`, `<Silhouette kind>`); once collected it shows the user's photo **without the overlay**: the square subject-only thumb (320px) in lists, Home, Nearby, colour rows and map previews, and the clean 1024px display copy in detail screens. The overlay appears only on the full export image and in the Photo Review preview.
- **Logo mark** (`<Logo>`, `.logo-mark`): 36px rounded square in `--pink`, white ring (r 8 of 24) with a white centre dot. It appears in the Home header, the photo overlay and the PWA icons.
- **Tab bar has 5 slots**: Home, Map, a raised round **Scan** button in the centre (`Camera` icon, pink gradient), Collection, Profile. (The artboards show 4 tabs; this spec wins.)
- Multi-color progress always uses the 5 ink dots in order red, yellow, green, blue, purple; uncollected dots are `--ink-off`.
- Stamp art: perforated-edge rectangle (multi-color shows the rainbow gradient on its line art); round stamp for single-color temples.
  Manhole art: dark disc with light concentric rings and petal pattern. Both are placeholder SVG components until real images exist.
- No fake status bar. No emoji. **Icons come only from `lucide-react`** (named imports, `strokeWidth={2}`, default `size={22}`, `aria-hidden` unless it is the only content of a control, which then needs an `aria-label`).
  Mapping: Home `House`, Map `MapPin`, Collection `Box`, Profile `User`, back `ChevronLeft`, row chevron `ChevronRight`, filter `SlidersHorizontal`, search `Search`,
  bell `Bell`, check `Check`, close `X`, share `Share2`, more `EllipsisVertical`, calendar `Calendar`, stamp `Stamp`, scan `ScanLine`, camera `Camera`, flash `Zap`, album `Image`,
  locate-me `LocateFixed`, lock `Lock`, quote `Quote`. If an icon is missing from this list, pick the closest lucide icon and add it here.

### 6.3 Screen specs

**Home**: title "TabiHiroi" (28px/700, pink) + tagline. "Overall Progress" card: 110px progress ring (pink on pale pink track) with the % in the centre, next to
"Manhole Covers 64 / 150" and "Stamps 87 / 200". Two side-by-side category cards (pink / lavender tinted) with art, name and "Explore ->".
"Recently Collected" with "View all" link: a **3-column grid of square cards** showing the user's subject-only photo thumbnails (no overlay). Show **1 row (3) or 2 rows (6)** depending on the height left below the category cards (measure with `ResizeObserver`; 2 rows only if both fit without scrolling). Tab bar. The Home artboard shows the 2-row (6) case.

**Manhole Covers**: back button, centred title, filter icon button. Search row (search field + square filter button).
Count row "64 / 150 Collected" left, "All Prefectures v" right, 4px progress bar (rainbow/pink). 2-column grid of cards:
grey art panel (130px high) with a check badge in the corner when collected, then name (15px/600) and "City" (muted).

**Manhole detail**: 400px pink hero (`.hero--photo`) with floating back / share / more buttons and the **user's clean photo (display copy, no overlay)** at 220px with a drop shadow.
Content sheet overlapping the hero (28px top radius): location line with pin icon, title (24px/700) + "Collected" pill, description (muted, 1.5 line height), pink "Anecdote" card with a quote icon,
"Collected on <date>". Bottom action row (`.detail-actions`): two grey pill buttons, **Export photo** (download icon) and **View on Map** (pin icon). An uncollected manhole shows the silhouette in the hero, no Export button, and a primary **Scan** button instead.

**Stamps overview**: stamp icon + "Stamps" (26px/700) + bell button; search row; "87 / 200 Collected" + progress.
Two cards: Multi-color (rainbow stamp art 78px, "Stamps with multiple ink passes", `47 / 120`, rainbow bar, chevron) and
Single-color (round purple stamp, "Stamps in a single color", `40 / 80`, lavender bar). Then Recently Collected.

**Multi-color list / Single-color list**: header like Manhole Covers. Vertical timeline (2px line, 12px dot per item, dot colour = item accent).
Item card: 60x66 stamp thumbnail, name, prefecture (muted), 5 ink dots + `n / 5` (multi) or one lavender dot (single),
right side: chevron (in progress), check badge (complete) or grey ring (single, not collected). Not-started stamps use a greyscale thumbnail.

**Stamp progress (multi-color detail)**: back and share buttons, 140px rainbow stamp art, title "Tokyo Station Stamp", prefecture, "In Progress" pill, 5-segment colour bar + `3 / 5`.
Card with one row per colour (`.color-row`): colour dot, 42x42 subject-only photo thumbnail (captured) or empty grey tile (not captured), colour name, "Completed May 12, 2024" / "Not captured yet",
and on the right a chevron (captured) or a pink **Scan** chip with a camera icon (not captured, opens the camera for that colour). Primary button "View Full Stamp".

**Scan (camera)**: dark gradient screen. Close button (translucent), centred "Position the stamp within the frame". 300px viewfinder with white corner brackets.
White "Scanning tips" card: 2x2 list (good lighting, keep flat, avoid glare, hold steady) + "Auto-detect" switch (disabled, "Coming soon").
Bottom controls: Album (left), 72px shutter (centre), Flash (right).

**Filter sheet**: dimmed screen, bottom sheet with 44px grab handle. Header: close, "Filter", pink "Reset". Sections: Status chips (All, In Progress, Completed, Not Started),
Prefecture select (full-width card), Colors (5 round 46px pastel swatches, selected one gets a white+pink double ring). Fixed bottom button "Show 87 Results".

**Completion (Stamp Completed / Manhole Collected, one component)**: `--dark` background with scattered confetti. White 26px-radius card (30px side margin, top 140px),
72px pink check badge overlapping the top edge (white 8px ring), title (24px/700), subtitle, 190px grey art panel, name, location, count row + pink progress bar,
full-width primary button ("View Stamp" / "View Manhole"), "Continue Collecting" text button.

**Tips (3 screens)**: top row = 3 page dots (active one is a 24px pink pill) centred, "Skip" right. "Tip n of 3" eyebrow, 22px title, steps
(60px tinted icon circle + 16px/600 title + 13px muted text). Tip 1 has the Mt. Fuji / torii / stamp illustration on a pale pink ground;
tips 2 and 3 show a 180px panel with a stamp / manhole inside corner brackets. Fixed primary button "Next tip" (last: "Start collecting").


**Nearby picker (`/scan`, from the tab-bar Scan button)**: close button top-right, title "What are you scanning?" (24px/700), muted line with a locate icon "Closest to you, within 2 km".
Up to 5 cards (`.nearby-item`): 50x56 thumbnail (subject-only user photo if collected, otherwise silhouette), name (15px/600), "Manhole · City" or "Stamp · City · 2 / 5", distance in pink with a pin icon ("120 m", "1.4 km"), right side a check badge (collected) or chevron.
Bottom: grey pill button "None of these, go back" (goes to Home). While locating show the line "Finding where you are".

**Choose stamp color (`.sheet` over the Nearby list, multi-color stamps only)**: handle, stamp name (20px/700), muted "Which color are you stamping? Remaining colors come first."
Five `.color-option` rows (swatch, colour name, "Collected" / "Remaining"); the first remaining colour is preselected (pink-chip background, white+pink ring on the swatch). Primary button "Open camera" with a camera icon.

**Nothing nearby / no location (`.empty-state`)**: 96px pink circle with an alert-circle icon, title "Nothing found nearby", text "We could not find a manhole or stamp within 2 km, or location is turned off. Check your location settings and try again.",
text button "Try again" (refresh icon), primary button "Back to Home" fixed at the bottom. Same screen for denied permission and for no results.

**Photo review (`/scan/review`)**: dark screen like the camera. Close button (translucent) and title "Review photo". The captured photo with the **overlay already composed** at 312px wide, drop shadow, muted caption
"Name, location and frame are added automatically." Bottom row: `.btn-on-dark` **Retake** (refresh icon) and `.btn-primary` **Validate** (check icon). No other dialog.

**Photo overlay spec (reference artboard, not a route)**: shows the composed overlay on a manhole photo and a stamp photo, with a numbered legend (1 Frame, 2 Landscape band, 3 Label chip, 4 App mark) in a `.card` using `.spec-row`. Geometry and colours are in section 4.3. The artboard also shows that thumbnails and the detail photo stay clean: only the full export image carries the overlay.

**Single stamp detail (`/stamps/single/:id`)**: same structure as Manhole detail with the clean stamp photo (190px, round-stamp variant, no overlay) in the hero, location "Kanagawa", title + "Collected" pill, "About this stamp" text,
pink "Fun fact" card with quote icon, a `.mini-map-card` (pin, name, prefecture, 110x56 static map snapshot), actions Export photo / View on Map.

**Map (`/map`)**: full-bleed map above the tab bar in the map style of section 7.3b. Chip row top (All selected / Manholes / Stamps, white chips with a soft shadow). Pins: manhole `--pink`, stamp `--lavender`; collected = filled with white ring,
uncollected = white fill with coloured ring; selected pin is larger with a 22px translucent halo; cluster = pink circle with white count. Locate-me button (`LocateFixed`) above the preview card.
Preview card (`.map-preview`): 52px photo thumb or silhouette, name, "Prefecture, City", status pill, right column with "View" link and a small pink **Scan** pill. Attribution "© OpenStreetMap · Protomaps" bottom-left.

**Profile (`/profile`)**: title "Profile" (26px/700), then labelled `.card` groups with 50px rows (lavender icon, label, muted value, chevron): **Language** (`.segmented`: English selected / Français);
**Backup and data** (Export backup `Upload`, Import backup `Download`, Export all photos `Image`, Storage used `HardDrive` with "182 MB"); **Catalogue** (Check for updates `RefreshCw`, value "v12 · Dec 5"); **About** (Replay tips `Play`, Version 1.0.0 with "MIT"). Tab bar with Profile active.

### 6.4 CSS (copy these files as they are, then extend)

Import order in `main.tsx`: `tokens.css`, `global.css`, `components.css`. Feature-specific styling goes in CSS Modules.
These exact files are also provided in the repo under `src/styles/`.

**`src/styles/tokens.css`**

```css
/* Design tokens. Import first in main.tsx. */
:root {
  /* surfaces + text */
  --bg: #FDF8F8;
  --surface: #FFFFFF;
  --art-bg: #F4EEF0;        /* grey panel behind manhole / stamp art */
  --dark: #323035;          /* completion + camera backgrounds */
  --text: #2A2230;
  --muted: #6B6270;         /* 4.5:1 on --bg */
  --line: #F1E6EA;

  /* brand */
  --pink: #C9306A;
  --pink-btn-top: #DE4A7E;
  --pink-soft: #FCE4EC;
  --pink-chip: #F9DCE5;
  --track-pink: #F6DDE5;
  --lavender: #7B5EC7;
  --lavender-mid: #9B7FD8;
  --lavender-soft: #EEE8FA;
  --blue-soft: #E4EEFA;

  /* multi-color stamp inks, in order */
  --c-red: #E0607E;
  --c-yellow: #F2C14E;
  --c-green: #4FAE8A;
  --c-blue: #6FA8DC;
  --c-purple: #B9A6E8;
  --ink-off: #E7DFE3;       /* color not collected yet */
  --rainbow: linear-gradient(90deg, #E0607E, #F2C14E, #4FAE8A, #5B9BD5, #9B7FD8);

  /* shape + elevation */
  --radius-card: 18px;
  --radius-sheet: 28px;
  --radius-pill: 99px;
  --shadow-card: 0 2px 12px rgba(80, 40, 60, .07);
  --shadow-btn: 0 6px 16px rgba(201, 48, 106, .3);
  --overlay: rgba(40, 30, 40, .5);

  /* layout */
  --tab-h: 84px;
  --screen-pad: 20px;
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);

  /* type */
  --font: 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --fs-xs: 12px; --fs-sm: 13px; --fs-md: 14px; --fs-lg: 16px;
  --fs-xl: 20px; --fs-2xl: 24px; --fs-3xl: 28px;

  /* photo overlay (baked into captured photos, see AGENTS.md 4.3) */
  --ov-frame-outer: #C9306A;  --ov-frame-inner: #FFFFFF;
  --ov-band: #FDF8F8;         --ov-band-ground: #F1D7E2;
  --ov-sun: #F7C9D6;          --ov-fuji: #BFB2E6;  --ov-torii: #D9534F;
  --ov-sakura: #F7C9D6;       --ov-sakura-edge: #E985A5;
  --ov-chip: rgba(255, 255, 255, .9);

  /* map style (custom @protomaps/basemaps flavor, see AGENTS.md 7.3) */
  --map-land: #F1EDE8;  --map-water: #CFE3F0;  --map-water-label: #6A99B8;
  --map-park: #D7E8D2;  --map-road: #FFFFFF;   --map-road-casing: #E2DAD0;
  --map-rail: #C9C3C6;  --map-label: #6B6270;
}
```

**`src/styles/global.css`**

```css
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0; background: var(--bg); color: var(--text);
  font-family: var(--font); font-size: var(--fs-md); line-height: 1.4;
  -webkit-tap-highlight-color: transparent;
}
h1, h2, h3, p { margin: 0; }
button { font-family: inherit; cursor: pointer; }
a { color: inherit; }
img, svg { display: block; max-width: 100%; }
:focus-visible { outline: 3px solid var(--lavender); outline-offset: 2px; }
#root { max-width: 480px; margin: 0 auto; min-height: 100dvh; position: relative; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

**`src/styles/components.css`**

```css
/* Shared primitives. Feature-specific styles go in CSS Modules next to the component. */

/* ---- layout ---- */
.screen { position: relative; min-height: 100dvh; padding: calc(var(--safe-top) + 56px) var(--screen-pad) calc(var(--tab-h) + var(--safe-bottom) + 16px); background: var(--bg); }
.screen--dark { background: var(--dark); color: #fff; padding-bottom: calc(var(--safe-bottom) + 34px); }
.screen--tips { padding-bottom: calc(var(--safe-bottom) + 110px); }
.row { display: flex; align-items: center; justify-content: space-between; }
.stack-gap { display: flex; flex-direction: column; gap: 12px; }
.grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.muted { color: var(--muted); font-size: var(--fs-xs); }
.page-title { font-size: 26px; font-weight: 700; }
.bar-title { font-size: 17px; font-weight: 600; }
.section-title { font-size: var(--fs-lg); font-weight: 600; }
.link-pink { font-size: var(--fs-sm); font-weight: 600; color: var(--pink); text-decoration: none; }

/* ---- surfaces ---- */
.card { background: var(--surface); border-radius: var(--radius-card); box-shadow: var(--shadow-card); }
.art-panel { background: var(--art-bg); border-radius: 18px; display: flex; align-items: center; justify-content: center; }

/* ---- header controls ---- */
.icon-btn { width: 44px; height: 44px; flex: none; display: flex; align-items: center; justify-content: center; border: 0; border-radius: 14px; background: var(--surface); color: var(--text); box-shadow: 0 2px 10px rgba(80, 40, 60, .08); }
.icon-btn--ghost { background: transparent; box-shadow: none; }
.search-row { display: flex; gap: 10px; margin-top: 18px; }
.search { flex: 1; display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 14px; border-radius: 16px; background: #F3EDEF; color: var(--muted); }
.search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: var(--fs-md) var(--font); color: var(--text); }
.search input::placeholder { color: var(--muted); }

/* ---- progress ---- */
.count-row { display: flex; justify-content: space-between; margin: 16px 0 8px; color: var(--muted); font-size: var(--fs-xs); }
.progress { height: 4px; border-radius: 4px; background: var(--lavender-soft); overflow: hidden; }
.progress__fill { display: block; height: 100%; border-radius: 4px; background: var(--rainbow); }
.progress--lavender .progress__fill { background: var(--lavender-mid); }
.progress--pink { background: var(--track-pink); }
.progress--pink .progress__fill { background: var(--pink); }
.progress--thick { height: 6px; }

/* ---- badges + dots ---- */
.check-badge { width: 26px; height: 26px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--pink); color: #fff; }
.check-badge--corner { position: absolute; top: 8px; right: 8px; width: 22px; height: 22px; }
.ring-badge { width: 26px; height: 26px; flex: none; border-radius: 50%; border: 2px solid #D8CDD2; }
.color-dots { display: flex; gap: 5px; margin: 6px 0 2px; }
.dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c, var(--ink-off)); }
.dot--red { --c: var(--c-red); } .dot--yellow { --c: var(--c-yellow); } .dot--green { --c: var(--c-green); }
.dot--blue { --c: var(--c-blue); } .dot--purple { --c: var(--c-purple); } .dot--off { background: var(--ink-off); }
.pill { display: inline-block; padding: 4px 10px; border-radius: var(--radius-pill); background: var(--pink-soft); color: var(--pink); font-size: var(--fs-xs); font-weight: 600; }

/* ---- grid card (manholes) ---- */
.collection-card { position: relative; padding: 12px; }
.collection-card__art { height: 130px; border-radius: 12px; background: #EDEBE8; display: flex; align-items: center; justify-content: center; }
.collection-card__name { margin-top: 10px; font-size: 15px; font-weight: 600; }

/* ---- timeline list (stamps) ---- */
.timeline { position: relative; margin-top: 16px; padding-left: 26px; }
.timeline::before { content: ""; position: absolute; left: 5px; top: 20px; bottom: 0; width: 2px; background: #EADFE4; }
.timeline-item { position: relative; display: flex; align-items: center; gap: 12px; padding: 10px; margin-bottom: 10px; }
.timeline-item::before { content: ""; position: absolute; left: -26px; top: 50%; width: 12px; height: 12px; margin-top: -6px; border-radius: 50%; background: var(--dot, #C9C3C6); }
.timeline-item__thumb { width: 60px; height: 66px; flex: none; display: flex; align-items: center; justify-content: center; }
.timeline-item__body { flex: 1; min-width: 0; }
.timeline-item__name { font-size: 15px; font-weight: 600; }

/* ---- buttons, chips, switch ---- */
.btn-primary { display: flex; align-items: center; justify-content: center; width: 100%; height: 54px; border: 0; border-radius: 28px; color: #fff; font: 600 var(--fs-lg) var(--font); text-decoration: none; background: linear-gradient(180deg, var(--pink-btn-top), var(--pink)); box-shadow: var(--shadow-btn); }
.btn-secondary { display: flex; align-items: center; justify-content: center; width: 100%; height: 52px; border: 0; border-radius: 26px; background: #EFE9EB; color: var(--text); font: 600 15px var(--font); }
.btn-text { border: 0; background: transparent; min-height: 44px; color: var(--muted); font-size: var(--fs-md); }
.btn-fixed { position: absolute; left: var(--screen-pad); right: var(--screen-pad); bottom: calc(var(--safe-bottom) + 34px); width: auto; }
.chip { padding: 10px 18px; border: 1px solid #E5DADF; border-radius: var(--radius-pill); background: var(--surface); font: 500 var(--fs-md) var(--font); color: var(--text); }
.chip--selected { background: var(--pink-chip); border-color: transparent; color: var(--pink); font-weight: 600; }
.switch { position: relative; flex: none; width: 46px; height: 28px; border-radius: 14px; background: var(--pink); }
.switch::after { content: ""; position: absolute; top: 3px; right: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; }
.switch--off { background: #D8CDD2; } .switch--off::after { right: auto; left: 3px; }

/* ---- tab bar ---- */
.tab-bar { position: fixed; left: 50%; transform: translateX(-50%); bottom: 0; width: 100%; max-width: 480px; height: calc(var(--tab-h) + var(--safe-bottom)); padding-top: 10px; display: flex; justify-content: space-around; background: var(--surface); border-top: 1px solid var(--line); }
.tab-bar__item { min-width: 60px; display: flex; flex-direction: column; align-items: center; gap: 4px; color: var(--muted); font-size: 11px; text-decoration: none; }
.tab-bar__item--active { color: var(--pink); font-weight: 600; }

/* ---- bottom sheet (filter) ---- */
.sheet-overlay { position: fixed; inset: 0; z-index: 20; background: var(--overlay); }
.sheet { position: fixed; z-index: 21; left: 50%; transform: translateX(-50%); bottom: 0; width: 100%; max-width: 480px; max-height: 86dvh; overflow-y: auto; padding: 12px var(--screen-pad) calc(var(--safe-bottom) + 100px); border-radius: var(--radius-sheet) var(--radius-sheet) 0 0; background: var(--bg); }
.sheet__handle { width: 44px; height: 5px; margin: 0 auto 14px; border-radius: 3px; background: #D8CDD2; }
.sheet__label { margin-top: 28px; font-size: 15px; font-weight: 600; }
.sheet__chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.swatch-row { display: flex; gap: 14px; margin: 14px 0 0 4px; }
.swatch { width: 46px; height: 46px; border: 0; border-radius: 50%; background: var(--c); }
.swatch--selected { box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--pink); }

/* ---- detail screens ---- */
.hero { height: 380px; display: flex; align-items: center; justify-content: center; background: #F4D3DC; }
.detail-sheet { position: relative; margin-top: -20px; padding: 24px var(--screen-pad); border-radius: var(--radius-sheet) var(--radius-sheet) 0 0; background: var(--bg); }
.info-card { margin-top: 16px; padding: 16px; border-radius: 16px; background: var(--pink-soft); }
.info-card__title { font-size: var(--fs-md); font-weight: 600; color: var(--pink); }
.info-card__text { margin-top: 8px; font-size: var(--fs-sm); line-height: 1.5; }

/* ---- completion modal (stamp + manhole share it) ---- */
.completion { position: absolute; left: 30px; right: 30px; top: 140px; padding: 52px 24px 24px; border-radius: 26px; background: var(--surface); text-align: center; color: var(--text); }
.completion__badge { position: absolute; top: -36px; left: 50%; width: 72px; height: 72px; margin-left: -36px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: linear-gradient(180deg, var(--pink-btn-top), var(--pink)); color: #fff; box-shadow: 0 0 0 8px var(--surface); }
.completion__art { height: 190px; margin: 20px 0 14px; }
.confetti { position: absolute; width: 7px; height: 12px; border-radius: 2px; background: var(--c); transform: rotate(var(--r)); pointer-events: none; }

/* ---- tips / how-to ---- */
.tips-dots { display: flex; gap: 6px; align-items: center; }
.tips-dots__dot { width: 8px; height: 8px; border-radius: 4px; background: #D8CDD2; }
.tips-dots__dot--active { width: 24px; background: var(--pink); }
.tips-eyebrow { margin-top: 22px; text-align: center; font-size: var(--fs-xs); font-weight: 600; color: var(--pink); }
.tips-title { margin-top: 4px; text-align: center; font-size: 22px; font-weight: 700; }
.step { display: flex; align-items: center; gap: 16px; margin-bottom: 22px; }
.step__icon { width: 60px; height: 60px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--pink-soft); color: var(--pink); }
.step__icon--lavender { background: var(--lavender-soft); color: var(--lavender); }
.step__icon--blue { background: var(--blue-soft); color: #4A6FC9; }
.step__title { font-size: var(--fs-lg); font-weight: 600; }
.step__text { margin-top: 4px; font-size: var(--fs-sm); line-height: 1.5; color: var(--muted); }
.frame { position: relative; display: flex; align-items: center; justify-content: center; }
.frame__corner { position: absolute; width: 34px; height: 34px; border: 4px solid var(--frame, var(--pink)); }
.frame__corner--tl { top: 0; left: 0; border-right: 0; border-bottom: 0; border-radius: 14px 0 0 0; }
.frame__corner--tr { top: 0; right: 0; border-left: 0; border-bottom: 0; border-radius: 0 14px 0 0; }
.frame__corner--bl { bottom: 0; left: 0; border-right: 0; border-top: 0; border-radius: 0 0 0 14px; }
.frame__corner--br { bottom: 0; right: 0; border-left: 0; border-top: 0; border-radius: 0 0 14px 0; }

/* ---- camera ---- */
.camera { background: linear-gradient(180deg, #4A484C, #222024); color: #fff; }
.camera__view { position: relative; height: 300px; margin: 28px 10px 0; }
.camera__video { position: absolute; inset: 18px; width: calc(100% - 36px); height: calc(100% - 36px); object-fit: cover; border-radius: 6px; }
.camera .frame { --frame: #fff; position: absolute; inset: 0; }
.camera__tips { margin-top: 26px; padding: 16px; border-radius: 18px; background: var(--surface); color: var(--text); }
.camera__tip-list { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 8px; margin-top: 12px; font-size: var(--fs-xs); }
.camera__controls { position: absolute; left: 30px; right: 30px; bottom: calc(var(--safe-bottom) + 34px); display: flex; align-items: center; justify-content: space-between; font-size: var(--fs-xs); }
.camera__side { width: 56px; display: flex; flex-direction: column; align-items: center; gap: 4px; border: 0; background: transparent; color: #fff; }
.shutter { width: 72px; height: 72px; padding: 0; display: flex; align-items: center; justify-content: center; border: 4px solid #fff; border-radius: 50%; background: transparent; }
.shutter::after { content: ""; width: 56px; height: 56px; border-radius: 50%; background: #fff; }

/* ---- map screen ---- */
.map-screen { position: fixed; inset: 0; max-width: 480px; margin: 0 auto; }
.map-canvas { position: absolute; inset: 0 0 calc(var(--tab-h) + var(--safe-bottom)) 0; }
.map-chips { position: absolute; z-index: 2; top: calc(var(--safe-top) + 16px); left: var(--screen-pad); right: var(--screen-pad); display: flex; gap: 8px; }
.map-locate { position: absolute; z-index: 2; right: var(--screen-pad); bottom: calc(var(--tab-h) + var(--safe-bottom) + 16px); }
.map-preview { position: absolute; z-index: 3; left: var(--screen-pad); right: var(--screen-pad); bottom: calc(var(--tab-h) + var(--safe-bottom) + 16px); display: flex; align-items: center; gap: 12px; padding: 12px; }
.map-preview ~ .map-locate { bottom: calc(var(--tab-h) + var(--safe-bottom) + 112px); }
.map-note { position: absolute; z-index: 2; left: 50%; transform: translateX(-50%); top: calc(var(--safe-top) + 72px); padding: 6px 12px; border-radius: var(--radius-pill); background: var(--surface); box-shadow: var(--shadow-card); font-size: var(--fs-xs); color: var(--muted); }
.maplibregl-ctrl-attrib { font-family: var(--font); }

/* ---- tab bar scan button, recent grid, placeholders, review, settings ---- */
.tab-bar__scan { width: 60px; height: 60px; margin-top: -26px; flex: none; display: flex; align-items: center; justify-content: center; border: 0; border-radius: 50%; color: #fff; text-decoration: none; background: linear-gradient(180deg, var(--pink-btn-top), var(--pink)); box-shadow: var(--shadow-btn); }
.recent-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
.recent-grid__cell { position: relative; aspect-ratio: 1; padding: 6px; overflow: hidden; }
.photo-thumb { width: 100%; height: 100%; object-fit: cover; border-radius: 12px; background: var(--art-bg); }
.silhouette { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; border-radius: 12px; background: var(--art-bg); color: #D9CFD4; }
.review__photo { display: block; width: 100%; max-height: 58dvh; margin-top: 24px; object-fit: contain; border-radius: 16px; background: #1B191D; }
.review__actions { position: absolute; left: var(--screen-pad); right: var(--screen-pad); bottom: calc(var(--safe-bottom) + 34px); display: flex; gap: 12px; }
.review__actions .btn-primary, .review__actions .btn-secondary { flex: 1; }
.nearby-note { margin: 6px 0 16px; color: var(--muted); font-size: var(--fs-sm); }
.nearby-item { display: flex; align-items: center; gap: 12px; padding: 10px; margin-bottom: 10px; width: 100%; text-align: left; border: 0; font: inherit; color: inherit; }
.nearby-item__dist { font-size: var(--fs-xs); font-weight: 600; color: var(--pink); }
.settings-group { margin-top: 18px; padding: 4px 16px; }
.settings-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: var(--fs-md); }
.settings-row:last-child { border-bottom: 0; }
.settings-row__value { color: var(--muted); font-size: var(--fs-sm); }

/* ---- logo, detail hero with photo, actions ---- */
.logo-mark { width: 36px; height: 36px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 11px; background: var(--pink); color: #fff; }
.hero--photo { position: relative; height: 400px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 24px; background: #F4D3DC; }
.hero__bar { position: absolute; z-index: 1; left: var(--screen-pad); right: var(--screen-pad); top: calc(var(--safe-top) + 56px); display: flex; justify-content: space-between; }
.hero__photo { display: block; width: 220px; border-radius: 12px; filter: drop-shadow(0 8px 18px rgba(80, 40, 60, .25)); }
.hero__photo--round { width: 190px; }
.detail-actions { position: absolute; left: var(--screen-pad); right: var(--screen-pad); bottom: calc(var(--safe-bottom) + 34px); display: flex; gap: 12px; }
.detail-actions .btn-secondary { flex: 1; width: auto; gap: 8px; }
.mini-map-card { display: flex; align-items: center; gap: 12px; margin-top: 12px; padding: 10px 12px; }
.mini-map-card__map { width: 110px; height: 56px; flex: none; border-radius: 10px; overflow: hidden; background: var(--map-land); }

/* ---- stamp progress rows (multi-color detail) ---- */
.color-row { display: flex; align-items: center; gap: 12px; padding: 8px 0; }
.color-row + .color-row { border-top: 1px solid var(--line); }
.color-row__dot { width: 12px; height: 12px; flex: none; border-radius: 50%; background: var(--c, #D8CDD2); }
.color-row__thumb { width: 42px; height: 56px; flex: none; border-radius: 6px; background: #EDE7EA; overflow: hidden; }
.color-row__body { flex: 1; min-width: 0; }
.scan-chip { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border: 0; border-radius: var(--radius-pill); background: var(--pink-soft); color: var(--pink); font: 600 var(--fs-xs) var(--font); }

/* ---- color chooser sheet + empty state + segmented control ---- */
.color-option { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); font: inherit; color: inherit; text-align: left; }
.color-option--selected { border-color: transparent; background: var(--pink-chip); }
.color-option__swatch { width: 22px; height: 22px; flex: none; border-radius: 50%; background: var(--c); }
.color-option--selected .color-option__swatch { box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--pink); }
.color-option__state { margin-left: auto; color: var(--muted); font-size: var(--fs-xs); }
.empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 640px; text-align: center; }
.empty-state__icon { width: 96px; height: 96px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--pink-soft); color: var(--pink); }
.empty-state__title { margin-top: 24px; font-size: 22px; font-weight: 700; }
.empty-state__text { max-width: 290px; margin-top: 10px; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }
.segmented { display: flex; gap: 8px; }
.segmented__item { padding: 8px 14px; border: 1px solid #E5DADF; border-radius: var(--radius-pill); background: var(--surface); font: 500 var(--fs-sm) var(--font); color: var(--text); }
.segmented__item--selected { border-color: transparent; background: var(--pink-chip); color: var(--pink); font-weight: 600; }
.btn-on-dark { display: flex; align-items: center; justify-content: center; gap: 8px; height: 54px; border: 0; border-radius: 27px; background: rgba(255, 255, 255, .16); color: #fff; font: 600 var(--fs-lg) var(--font); text-decoration: none; }
.spec-row { display: flex; gap: 12px; align-items: flex-start; padding: 9px 0; }
.spec-row + .spec-row { border-top: 1px solid var(--line); }
.spec-row__num { width: 22px; height: 22px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--pink); color: #fff; font-size: var(--fs-xs); font-weight: 700; }
```

---

## 7. Map (MapLibre GL JS + PMTiles)

### 7.1 Setup

```ts
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';

const protocol = new Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);          // once, at module scope in map/mapStyle.ts

// public/map/japan.pmtiles is served at <base>/map/japan.pmtiles (dev, preview and GitHub Pages)
const PMTILES_URL = new URL(`${import.meta.env.BASE_URL}map/japan.pmtiles`, window.location.origin).href;

export const mapStyle: maplibregl.StyleSpecification = {
  version: 8,
  glyphs: import.meta.env.VITE_MAP_GLYPHS_URL ?? 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
  sources: { basemap: { type: 'vector', url: `pmtiles://${PMTILES_URL}`, attribution: '© OpenStreetMap contributors · Protomaps' } },
  layers: layers('basemap', namedFlavor('light'), { lang: 'en' }),
};
```

- Check the installed `@protomaps/basemaps` README for the exact `layers` / flavor API of that version.
- Plain `maplibre-gl` in a `useMapLibre` hook (create in `useEffect`, `map.remove()` on cleanup). No `react-map-gl`.
- The tile file path is fixed: **`public/map/japan.pmtiles`** locally, **`<repo root>/map/japan.pmtiles`** once deployed (so `https://<user>.github.io/tabi-hiroi/map/japan.pmtiles`). Always build the URL from `BASE_URL`; never hardcode `/tabi-hiroi/`.
- Glyphs default to the public Protomaps glyph host (remote). For a fully self-contained app, self-host them under `public/map/fonts/` later and set `VITE_MAP_GLYPHS_URL`.
- Keep the attribution control visible (OSM + Protomaps). It is a licence requirement.

### 7.2 Producing the file (once, not an npm dependency)

```bash
pmtiles extract https://build.protomaps.com/<YYYYMMDD>.pmtiles public/map/japan.pmtiles \
  --bbox=122.9,24.0,146.0,45.6 --maxzoom=12
```

- **GitHub limits**: git rejects files over 100 MB and warns above 50 MB. Git LFS files are not served by GitHub Pages. Pick `--maxzoom` (and, if needed, a tighter bbox) so the file stays **under 100 MB, ideally under 50 MB**. Check the size before committing.
- Add `public/map/` to `.gitignore` only if the file is produced outside the repo; otherwise commit it to `dev`. Verify on the first deploy that the host answers **Range requests** for the file (GitHub Pages normally does); if not, tell the user.
- In `vite-plugin-pwa`, exclude it from precaching: `workbox.globIgnores: ['**/map/**']`.

### 7.3 Map screen behaviour

- Full-bleed map behind the tab bar. Top overlay: chips `All | Manholes | Stamps` (`.chip`). Bottom-right: round locate-me button (`LocateFixed`, `.icon-btn`).
- Items come from **one GeoJSON source** (`itemsGeoJson.ts` builds it from items + captures) with clustering on; **no DOM markers**.
  Colours: manholes `--pink`, stamps `--lavender`; collected = filled circle with white ring; not collected = white fill with coloured stroke.
- Tapping a point opens a bottom preview card (`.card`: thumb or silhouette, name, prefecture/city, status badge, "View" link, "Scan" button). Tapping a cluster zooms in; tapping empty map closes the card.
- `?focus=manhole:<id>` / `?focus=stamp:<id>` flies to the item (zoom 15) and opens its preview.
- Locate-me: one-shot `getCurrentPosition` on tap only, blue dot, `flyTo`. If denied, show an inline message; do not nag.
- Initial view: fit bounds to all items (Tokyo if empty). Rotation off, pitch 0.
- **Online-only in the MVP.** Collection, photos and lists work offline; the basemap does not. When tile requests fail keep the markers on the plain `--bg` background with a small "Map tiles unavailable offline" note.
  The Cache API cannot store partial (206) responses, so do not try to cache PMTiles range responses with Workbox. Because the file is same-origin, a later "Download map for offline" stretch is possible:
  cache the whole file and serve ranges with Workbox `RangeRequestsPlugin`. Do not build it without asking.

### 7.3b Map style (custom flavor from tokens)

Build the basemap from `namedFlavor('light')` and override it with the `--map-*` tokens (mirror them as constants in one `mapFlavor` object in `mapStyle.ts`):
land `#F1EDE8`, water `#CFE3F0` (labels `#6A99B8`), parks `#D7E8D2`, roads white with `#E2DAD0` casing, rail `#C9C3C6` dashed, place labels `#6B6270`.
Keep the map calm: no POI icons, no building extrusions, minimal labels so the pins stand out. Pins are circle layers (section 7.3), clusters are pink with white count text.

### 7.4 CSS for the map screen (already in `components.css`)

```css
.map-screen { position: fixed; inset: 0; max-width: 480px; margin: 0 auto; }
.map-canvas { position: absolute; inset: 0 0 calc(var(--tab-h) + var(--safe-bottom)) 0; }
.map-chips { position: absolute; z-index: 2; top: calc(var(--safe-top) + 16px); left: var(--screen-pad); right: var(--screen-pad); display: flex; gap: 8px; }
.map-locate { position: absolute; z-index: 2; right: var(--screen-pad); bottom: calc(var(--tab-h) + var(--safe-bottom) + 16px); }
.map-preview { position: absolute; z-index: 3; left: var(--screen-pad); right: var(--screen-pad); bottom: calc(var(--tab-h) + var(--safe-bottom) + 16px); display: flex; align-items: center; gap: 12px; padding: 12px; }
.map-preview ~ .map-locate { bottom: calc(var(--tab-h) + var(--safe-bottom) + 112px); }
.map-note { position: absolute; z-index: 2; left: 50%; transform: translateX(-50%); top: calc(var(--safe-top) + 72px); padding: 6px 12px; border-radius: var(--radius-pill); background: var(--surface); box-shadow: var(--shadow-card); font-size: var(--fs-xs); color: var(--muted); }
.maplibregl-ctrl-attrib { font-family: var(--font); }
```

---

## 8. Data: catalogue sync, search, backup, i18n

### 8.1 Catalogue (in IndexedDB, updatable)

- First run: load `src/data/seed-catalogue.json` into `items`. The seed uses the sample entries from the design (Tokyo/Osaka/Kyoto/Hokkaido manholes; Tokyo Station, Kyoto Station, Osaka Castle, Hokkaido University, Yokohama Red Brick; Fushimi Inari Taisha, Kamakura Temple, Nara Park, Senso-ji Temple, Meiji Shrine) with real coordinates and marked approximations.
- Remote update: `services/catalogueSync.ts` downloads JSON from **`VITE_CATALOGUE_URL`** (one configurable URL, set in `.env`; if empty the sync is disabled).
  - Runs on app start when `navigator.onLine`, again on the `online` event, at most once per 24 h, and on demand from Profile -> "Check for updates". Use `If-None-Match` with the stored ETag.
  - Remote shape (validate with `zod`; reject the whole file if invalid and keep the old data):
    ```ts
    { schemaVersion: 1, catalogueVersion: number, updatedAt: string, items: Item[] }
    ```
  - **Upsert by `id`** in one Dexie transaction, rebuild `searchText` for changed items. An item missing upstream is flagged `retired: true`, never deleted if the user has a capture. **Never touch `captures`.**
  - Show the result in Profile (version, last checked, "Up to date" / "N items updated"). Network failures are silent except in Profile.
- Coordinates are validated in the loader (lat 20-46, lng 122-154).

### 8.2 Search and filters

- Search field matches **item name (any language, including Japanese), prefecture name (any language) or postal code**.
- `normalizeText(s)`: NFKC -> lowercase -> strip diacritics (NFD, remove combining marks, so "kyōto"/"Kyoto" match) -> katakana to hiragana (shift U+30A1-30F6 by -0x60) -> trim and collapse spaces.
  `searchText` per item = normalised names (en, fr, ja, jaKana) + city + prefecture names + postal digits.
- Postal codes: if the query is 3+ digits (hyphen allowed, `542-0076` -> `5420076`), match as a **prefix** of `postalCode`.
- Ranking: exact name match first, then name starts-with, then any substring match. Debounce 150 ms.
- Prefecture dropdown/filter: all 47 **sorted alphabetically** in the current language (`new Intl.Collator(lang).compare`), with "All Prefectures" first.

### 8.3 Backup and restore (Profile -> Backup and data)

- **Export backup**: builds `tabihiroi-backup-YYYY-MM-DD.zip` with `fflate`, containing `manifest.json` (`{ app: 'TabiHiroi', schemaVersion, exportedAt, lang, items, captures metadata }`) and `photos/<key>.jpg` (`fullBlob`, with overlay) and `display/<key>.jpg` (`displayBlob`, clean). Saved with `saveFile` so the user chooses where (4.5).
  The overlay cannot be removed from `fullBlob`, so the clean display copy is stored too; thumbnails are regenerated from it on import (square subject crop, same as 4.4).
- **Import backup**: file picker (`showOpenFilePicker` or `<input type="file">`) -> validate `manifest.json` with `zod` and `schemaVersion` -> ask **Merge** (keep newer capture per key) or **Replace everything** -> write in one transaction -> regenerate thumbs/display copies with a progress indicator.
- Corrupt or foreign files show a clear error and change nothing.

### 8.4 Languages (i18n)

- UI languages: **English and French** (`locales/en.json`, `locales/fr.json`); initial value from `navigator.language`, stored in `meta.lang`, switchable in Profile. Dates and distances formatted with `Intl`.
- Item data is multilingual (`LocalizedText`). The detail screens show the name in the UI language and the Japanese name below it when present. Missing translations fall back to English, then Japanese.
- Japanese UI is not built; Japanese is data only (names, search).

---

## 9. PWA

- Manifest: `name` "TabiHiroi", `short_name` "TabiHiroi", `display: standalone`, `orientation: portrait`, `theme_color: #C9306A`, `background_color: #FDF8F8`, icons 192/512 + maskable.
  `start_url` and `scope` must equal the Vite `base` (`/tabi-hiroi/` in production); define `base` once in `vite.config.ts` and reuse it.
- Precache the app shell, bundled fonts and the seed catalogue. Exclude `**/map/**` from precaching (section 7.2). Remote resources (glyphs, catalogue JSON) are fetched at runtime and never required to open the app.
- Show a small "Update available" toast when a new service worker is ready.
- Test installability with `npm run build && npm run preview` on a phone over HTTPS.
- App icon / logo: until the user provides one, `assets/logo.svg` is the mark from section 6.2 (`--pink` rounded square, white ring and centre dot). It is used for the PWA icons (192/512/maskable with safe padding), the overlay and the About screen.

---

## 10. Deployment (GitHub Pages from `main` root)

- The sources live on **`dev`**. A GitHub Action (already in `.github/`, **read it first and do not change it without asking**) builds and publishes the build output to the **root of `main`** (no `dist/` folder on `main`).
  Never commit build output to `dev`; never edit `main` by hand.
- The site URL is `https://<user>.github.io/tabi-hiroi/`, so in `vite.config.ts`: `base: '/tabi-hiroi/'`. All asset, route, service-worker and PMTiles URLs derive from `import.meta.env.BASE_URL`.
- Hash routing (`createHashRouter`) avoids 404s on refresh. Put an empty `public/.nojekyll` so Pages does not run Jekyll.
- `vite preview` must work at the same base for local checks (`http://localhost:4173/tabi-hiroi/`).
- Keep every deployed file under GitHub's limits (see 7.2) and the total site under the Pages size limit.
- `LICENSE`: MIT, "Copyright (c) <year> <owner>" (ask the user for the holder name). Add `"license": "MIT"` to `package.json`, and a License line in the About screen and README.

---

## 11. Testing (Vitest)

- Unit (required): collection rules and progress math; `normalizeText` and the search ranking (kanji, hiragana vs katakana, diacritics, `542-0076` postal prefix); nearest-5 + haversine + radius; catalogue merge (upsert, retired, captures untouched, invalid JSON rejected, ETag path);
  backup export -> import round trip (merge and replace) with `fake-indexeddb` + `fflate`; `overlayLayout`; `saveFile` branches (picker / share / download / error); photo pipeline (mock canvas): size limits, **`thumbBlob` and `displayBlob` are produced without calling `composeOverlay`, only `fullBlob` is**, thumb is a centred square crop; prefecture alphabetical sort in en and fr.
- Component: ProgressBar/RainbowBar/ColorDots, TimelineItem states, FilterSheet count, TipsFlow (Next tip -> Start collecting, Skip), CompletionCard, Recent grid (3 vs 6 cells by measured height, mock `ResizeObserver`), Nearby picker ("None of these" -> Home), Photo review (Retake / Validate), language switch.
- Integration: validating the last colour of a multi-color stamp opens the Completed screen; single-color stamp needs exactly one photo; retake replaces; no dialogs between shutter and Validate.
- jsdom has no WebGL: `vi.mock('maplibre-gl')` and `vi.mock('pmtiles')`; test `itemsGeoJson.ts` and the `?focus=` parser instead. Mock `getUserMedia`, `geolocation`, `navigator.share`, `showSaveFilePicker` in `src/test/setup.ts`.
- Query by role/label, not class names.

---

## 12. Code style and quality

- Function components + hooks only. No default exports except route screens.
- Derive, do not duplicate: progress comes from live DB queries (`useLiveQuery`), not stored counters.
- Accessibility is required: real `<button>`/`<a>`, labelled icon buttons, 44px touch targets, 4.5:1 text contrast, visible focus ring, `prefers-reduced-motion` respected.
- No `console.log` in committed code. Small files (< 200 lines). Conventional Commits. Work on `dev`.

---

## 13. Build order (one milestone per commit/PR; run the definition of done each time)

1. Scaffold: Vite (`base`), TS, ESLint, Vitest, PWA, tokens/global/components CSS, fonts, i18n, hash router, TabBar (5 slots), placeholder screens, MIT licence, `.nojekyll`. Confirm the existing workflow still deploys.
2. Domain + DB: types, seed catalogue, prefectures, Dexie schema, repositories, **collection rules and search with tests**.
3. Shared components (cards, bars, dots, pills, silhouette, art, timeline items, sheet, thumbs).
4. Manhole screens (list, detail, collected) with search + filter.
5. Stamp screens (overview, lists, multi detail, single detail).
6. Scan: nearby picker, camera, **overlay composer**, review screen, photo pipeline and storage (section 4) with tests.
7. Completion screens + routing after Validate.
8. Home (progress ring, category cards, responsive Recently Collected 3/6).
9. Tips flow + first-launch logic. Filter sheet wired to both lists.
10. Map (section 7).
11. Profile: language, **backup export/import**, export all photos, storage usage, catalogue sync + "Check for updates".
12. PWA polish: icons, offline check, update toast, persistent storage, final deploy check on a phone.

---

## 14. Out of scope (do not build)

Accounts/login, backend, cloud sync, turn-by-turn navigation, automatic stamp/manhole recognition, social sharing, payments, a Japanese UI translation,
offline map downloads (stretch, section 7.3), writing to the phone gallery.

---

## 15. Still to confirm with the user (ask before building the affected part)

- `VITE_CATALOGUE_URL`: the exact URL of the remote catalogue JSON (and its schema if it already exists).
- Target devices / minimum iOS and Android versions.
- The app logo/icon (a placeholder mark is used until supplied) and the copyright holder name for the MIT licence.
- The full catalogue (150 manholes, 200 stamps: names in en/fr/ja, prefecture, city, postal code, description, anecdote/fun fact, coordinates, colour list per multi-color stamp).
- Nearby picker: confirm the 2 km radius and that it lists both collected and uncollected items.
- Whether Google Fonts-free glyphs should be self-hosted for the map before release.
