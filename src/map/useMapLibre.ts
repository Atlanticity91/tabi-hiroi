/**
 * useMapLibre hook (AGENTS.md 7.1).
 *
 * Creates a MapLibre GL JS map in a useEffect and removes it on cleanup.
 * Plain maplibre-gl — no react-map-gl.
 */

import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { mapStyle } from '@/map/mapStyle';

/**
 * Options for useMapLibre.
 */
export interface UseMapLibreOptions {
  container: HTMLElement | null;
  center?: [number, number];
  zoom?: number;
  onLoad?: (map: maplibregl.Map) => void;
}

/**
 * Creates and manages a MapLibre map instance. Returns the map (or null
 * while it is still mounting) plus a helper to flyTo / fitBounds.
 */
export function useMapLibre({
  container,
  center,
  zoom,
  onLoad,
}: UseMapLibreOptions) {
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!container) return;

    const newMap = new maplibregl.Map({
      container,
      style: mapStyle,
      center: center ?? [139.7671, 35.6812], // Tokyo fallback
      zoom: zoom ?? 12,
      hash: false,
      interactive: true,

      pitch: 0,
      touchZoomRotate: false,
    });

    mapRef.current = newMap;

    newMap.on('load', () => {
      setMap(newMap);
      onLoad?.(newMap);
    });

    return () => {
      newMap.remove();
      mapRef.current = null;
      setMap(null);
    };
  }, [container, center, zoom, onLoad]);

  return { map };
}
