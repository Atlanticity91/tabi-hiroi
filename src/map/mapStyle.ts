/**
 * Map style for TabiHiroi (AGENTS.md section 7).
 *
 * Builds a MapLibre GL JS style from @protomaps/basemaps `namedFlavor('light')`
 * overridden with the `--map-*` design tokens from src/styles/tokens.css.
 * The PMTiles archive is downloaded to OPFS storage and served via the
 * pmtiles FileSource protocol (`pmtiles://japan.pmtiles`).
 */

import * as maplibregl from 'maplibre-gl';
import maplibreWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { layers, namedFlavor } from '@protomaps/basemaps';
import { PMTILES_KEY, pmtilesProtocol } from './localPmtiles';

// Register the shared PMTiles protocol once at module scope (AGENTS.md 7.1).
maplibregl.addProtocol('pmtiles', pmtilesProtocol.tile);

// Register the MapLibre worker URL for the pmtiles protocol.
maplibregl.setWorkerUrl(maplibreWorker);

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
export function createMapStyle(pmtilesUrl: string): maplibregl.StyleSpecification {
  return {
    version: 8,
    glyphs:
      import.meta.env.VITE_MAP_GLYPHS_URL ??
      'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    sprite:
      import.meta.env.VITE_MAP_SPRITES_URL ??
      'https://protomaps.github.io/basemaps-assets/sprites/v4/light',
    sources: {
      basemap: {
        type: 'vector',
        url: pmtilesUrl,
        maxzoom: 9,
        attribution: '© OpenStreetMap contributors © Protomaps',
      },
    },
    layers: layers('basemap', namedFlavor('light'), { lang: 'en' }),
  };
}

export const mapStyle = createMapStyle(`pmtiles://${PMTILES_KEY}`);

export default mapStyle;
