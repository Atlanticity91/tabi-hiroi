/**
 * Map style for TabiHiroi (AGENTS.md section 7).
 *
 * Builds a MapLibre GL JS style from @protomaps/basemaps `namedFlavor('light')`
 * overridden with the `--map-*` design tokens from src/styles/tokens.css.
 * The PMTiles source is served from public/map/japan.pmtiles (gitignored locally,
 * committed to dev branch). All URLs derive from import.meta.env.BASE_URL.
 */

import * as maplibregl from 'maplibre-gl';
import maplibreWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { Protocol } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';

// Register the PMTiles protocol once at module scope (AGENTS.md 7.1).
maplibregl.addProtocol('pmtiles', new Protocol().tile);

// Register the MapLibre worker URL for the pmtiles protocol.
maplibregl.setWorkerUrl(maplibreWorker);

// Build the PMTiles URL from BASE_URL so it works on dev, preview, and GitHub Pages
// (never hardcode /tabi-hiroi/). (AGENTS.md 7.1, 10)
const PMTILES_PATH = `${import.meta.env.BASE_URL}map/japan.pmtiles`;

// Optional override for hosting the PMTiles file externally (recommended when the
// file is too large for GitHub Pages / served as a Git LFS pointer).
const configuredPmtilesUrl = (import.meta.env.VITE_MAP_PMTILES_URL as string | undefined)?.trim();

// Use an absolute URL after the pmtiles:// prefix. Mobile/PWA WebViews can fail
// to resolve a bare path (pmtiles:///...) for range requests, leaving the basemap grey.
const pmtilesUrl = configuredPmtilesUrl
  ? configuredPmtilesUrl
  : typeof window !== 'undefined'
    ? new URL(PMTILES_PATH, window.location.href).href
    : PMTILES_PATH;
const PM_TILES_URL = `pmtiles://${pmtilesUrl}`;

/**
 * Custom basemap flavor constants mirrored from --map-* design tokens
 * (AGENTS.md 7.3b).
 */
export const mapFlavor = {
  land: '#F1EDE8',
  water: '#CFE3F0',
  waterLabel: '#6A99B8',
  park: '#D7E8D2',
  road: '#FFFFFF',
  roadCasing: '#E2DAD0',
  rail: '#C9C3C6',
  label: '#6B6270',
} as const;

/**
 * MapLibre GL JS style specification for TabiHiroi.
 *
 * Built from namedFlavor('light') and overridden with the --map-* tokens.
 * Keeps the map calm: no POI icons, no building extrusions, minimal labels
 * so the pins stand out. (AGENTS.md 7.1, 7.3b)
 */
export const mapStyle: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
  version: 8,
  glyphs:
    import.meta.env.VITE_MAP_GLYPHS_URL ??
    'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
  sources: {
    basemap: {
      type: 'vector',
      url: PM_TILES_URL,
      attribution: '© OpenStreetMap contributors · Protomaps',
    },
  },
  layers: layers('basemap', namedFlavor('light'), { lang: 'en' }),
};

export default mapStyle;
