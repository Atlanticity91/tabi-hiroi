/**
 * MapScreen (AGENTS.md section 7).
 *
 * Full-bleed MapLibre GL JS map with PMTiles basemap. Custom DOM marker pins
 * drive all pins (no DOM markers layer). Manhole pins are pink (#977dc4),
 * stamp pins are lavender (#7B5EC7); collected = filled circle with white
 * ring, not collected = white fill with coloured stroke.
 *
 * Clicking a pin centers the map on it and opens its preview card.
 * Supports ?focus=manhole:<id> / ?focus=stamp:<id> to fly to an item and
 * open its preview card. Locate-me button does a one-shot geolocation.
 * Online-only in the MVP.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createMapStyle, mapStyle } from '@/map/mapStyle';
import {
  ensureLocalPmtiles,
  getPmtilesDownloadUrl,
  subscribePmtilesProgress,
  type PmtilesDownloadProgress,
} from '@/map/localPmtiles';
import { buildItemsGeoJSON } from '@/map/itemsGeoJson';
import { MapPreviewCard } from './MapPreviewCard';
import styles from './mapScreen.module.css';

const TOKYO_CENTER: [number, number] = [139.7671, 35.6812];
const INITIAL_ZOOM = 11;

interface MapPointFeature {
  id: string;
  kind: 'manhole' | 'stamp';
  name: string;
  prefectureCode: string;
  collected: boolean;
  captured: number;
  total: number;
  colors?: string[];
}

interface PinMarker {
  marker: maplibregl.Marker;
  id: string;
  kind: 'manhole' | 'stamp';
  name: string;
  prefectureCode: string;
  collected: boolean;
  captured: number;
  total: number;
  colors?: string[];
}

function pinColors(kind: 'manhole' | 'stamp', collected: boolean): { bg: string; border: string } {
  if (kind === 'manhole') {
    return collected
      ? { bg: '#C9306A', border: '#F4C8D8' }
      : { bg: '#F2D7E2', border: '#C9306A' };
  }
  return collected
    ? { bg: '#7B5EC7', border: '#DDD3F3' }
    : { bg: '#E7DFF7', border: '#7B5EC7' };
}

function applyPinStyle(el: HTMLElement, kind: 'manhole' | 'stamp', collected: boolean, selected: boolean): void {
  const { bg, border } = pinColors(kind, collected);
  el.className = `pin pin-${kind}${collected ? ' pin-collected' : ' pin-uncollected'}${selected ? ' pin-selected' : ''}`;
  el.style.position = 'absolute';
  el.style.width = selected ? '38px' : '32px';
  el.style.height = selected ? '38px' : '32px';
  el.style.borderRadius = '50% 50% 50% 0';
  el.style.transform = selected ? 'rotate(-45deg) scale(1.05)' : 'rotate(-45deg)';
  el.style.transformOrigin = 'center';
  el.style.cursor = 'pointer';
  el.style.zIndex = selected ? '80' : '50';
  el.style.background = bg;
  el.style.border = `3px solid ${border}`;
  el.style.boxSizing = 'border-box';
  el.style.boxShadow = selected
    ? `0 0 0 4px rgba(151, 125, 196, 0.35), 0 6px 14px rgba(0,0,0,0.35)`
    : '0 2px 6px rgba(0,0,0,0.25)';
  el.style.transition = 'width 120ms ease, height 120ms ease, box-shadow 120ms ease, transform 120ms ease';
}

function createPinElement(kind: 'manhole' | 'stamp', collected: boolean): HTMLElement {
  const el = document.createElement('div');
  applyPinStyle(el, kind, collected, false);
  return el;
}

export function MapScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();

  const mapRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const [preview, setPreview] = useState<MapPointFeature | null>(null);
  const [mapFilter, setMapFilter] = useState<'all' | 'manhole' | 'stamp'>('all');
  const [markersVersion, setMarkersVersion] = useState(0);
  const [tilesUnavailable, setTilesUnavailable] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<PmtilesDownloadProgress | null>(null);

  const pinMarkersRef = useRef<Map<string, PinMarker>>(new Map());
  const selectedPinIdRef = useRef<string | null>(null);
  const mapFilterRef = useRef<'all' | 'manhole' | 'stamp'>('all');

  const updateSelectedPin = useCallback((id: string | null) => {
    const prevId = selectedPinIdRef.current;
    if (prevId && prevId !== id) {
      const prev = pinMarkersRef.current.get(prevId);
      if (prev) applyPinStyle(prev.marker.getElement(), prev.kind, prev.collected, false);
    }
    selectedPinIdRef.current = id;
    if (id) {
      const next = pinMarkersRef.current.get(id);
      if (next) applyPinStyle(next.marker.getElement(), next.kind, next.collected, true);
    }
  }, []);

  // Apply map filter to DOM markers
  const handleMapFilter = useCallback(
    (kind: 'all' | 'manhole' | 'stamp') => {
      mapFilterRef.current = kind;
      setMapFilter(kind);
      pinMarkersRef.current.forEach((markerItem) => {
        if (kind === 'all') {
          markerItem.marker.getElement().style.display = 'block';
        } else if (kind === markerItem.kind) {
          markerItem.marker.getElement().style.display = 'block';
        } else {
          markerItem.marker.getElement().style.display = 'none';
        }
      });
    },
    [],
  );

  // Download (or reuse) the PMTiles archive in OPFS, then create MapLibre
  // once the local file source is registered.
  useEffect(() => {
    const unsubscribeProgress = subscribePmtilesProgress((progress) => {
      setDownloadProgress(progress.done ? null : progress);
    });

    if (!mapRef.current) return unsubscribeProgress;

    let cancelled = false;
    let mapInstance: maplibregl.Map | null = null;
    let handleResize: (() => void) | null = null;
    const resizeTimers: number[] = [];

    const init = async () => {
      let style = mapStyle;
      try {
        await ensureLocalPmtiles();
      } catch (error) {
        // OPFS unavailable or download failed: fall back to remote PMTiles.
        console.warn('[map] local PMTiles unavailable, using remote URL', error);
        style = createMapStyle(`pmtiles://${getPmtilesDownloadUrl()}`);
      }

      if (cancelled || !mapRef.current) return;

      const instance = new maplibregl.Map({
        container: mapRef.current,
        style,
        center: TOKYO_CENTER,
        zoom: INITIAL_ZOOM,
        hash: false,
        interactive: true,
        pitch: 0,
        touchZoomRotate: false,
      });
      mapInstance = instance;

      setMap(instance);

      instance.on('error', (e) => {
        // Helps diagnose mobile/PWA basemap issues (range requests, PMTiles URL, etc.)
        console.error('[map] error', e?.error ?? e);
        setTilesUnavailable(true);
      });

      instance.on('load', () => {
        setTilesUnavailable(false);
        // Mobile PWAs can report stale container measurements during first paint.
        instance.resize();
        resizeTimers.push(window.setTimeout(() => instance.resize(), 0));
        resizeTimers.push(window.setTimeout(() => instance.resize(), 250));

        // Build and add GeoJSON source (the pins)
        buildItemsGeoJSON().then((geoJSON) => {
          if (cancelled) return;
          instance.addSource('items', {
            type: 'geojson',
            data: geoJSON,
            cluster: true,
            clusterMaxZoom: 14,
            clusterRadius: 50,
          } as maplibregl.GeoJSONSourceSpecification);

          // Fit bounds to all items (AGENTS.md 7.3)
          const bounds = new maplibregl.LngLatBounds();
          geoJSON.features.forEach((f) => {
            bounds.extend(f.geometry.coordinates as [number, number]);
          });
          if (!bounds.isEmpty()) {
            instance.fitBounds(bounds, { padding: 40, duration: 0 });
          }

          // Render custom DOM marker pins
          geoJSON.features.forEach((feature) => {
            const properties = feature.properties as {
              id: string;
              kind: 'manhole' | 'stamp';
              name: string;
              prefectureCode: string;
              collected: boolean;
              colors?: string[];
            };
            const coords = feature.geometry.coordinates as [number, number];
            const isCollected = feature.properties.collected as boolean;
            const kind = feature.properties.kind as 'manhole' | 'stamp';

            const el = createPinElement(kind, isCollected);
            const marker = new maplibregl.Marker({
              element: el,
              anchor: 'bottom-right',
            })
              .setLngLat(coords)
              .addTo(instance);

            marker.getElement().addEventListener('click', (e) => {
              e.stopPropagation();
              // Center map on clicked pin
              instance.flyTo({ center: coords, zoom: 15, duration: 500 });
              updateSelectedPin(properties.id);
              setPreview({
                id: properties.id,
                kind: properties.kind,
                name: properties.name,
                prefectureCode: properties.prefectureCode,
                collected: isCollected,
                captured: 0,
                total: 1,
                colors: properties.colors,
              });
            });

            pinMarkersRef.current.set(properties.id, {
              marker,
              id: properties.id,
              kind: properties.kind,
              name: properties.name,
              prefectureCode: properties.prefectureCode,
              collected: isCollected,
              captured: 0,
              total: 1,
              colors: properties.colors,
            });
          });

          // Apply current filter state after layers are created
          handleMapFilter(mapFilterRef.current);
          setMarkersVersion((v) => v + 1);
        });

        // Map click - close preview if clicking empty map
        instance.on('click', () => {
          updateSelectedPin(null);
          setPreview(null);
        });

        // Cluster click - zoom in
        instance.on('click', 'clusters', (e) => {
          const features = instance.queryRenderedFeatures(e.point, {
            layers: ['clusters'],
          });
          if (features && features.length > 0) {
            const zoom = (features[0].properties as { cluster_zoom?: number }).cluster_zoom as number;
            const coords = (features[0].geometry as unknown as { coordinates: [number, number] }).coordinates;
            instance.flyTo({
              center: coords,
              zoom: zoom + 2,
              duration: 1000,
            });
          }
        });

        // Cluster mouseover - cursor pointer
        instance.on('mouseenter', 'clusters', () => {
          instance.getCanvas().style.cursor = 'pointer';
        });
        instance.on('mouseleave', 'clusters', () => {
          instance.getCanvas().style.cursor = '';
        });
      });

      handleResize = () => instance.resize();
      window.addEventListener('resize', handleResize);
      window.visualViewport?.addEventListener('resize', handleResize);
    };

    void init();

    return () => {
      cancelled = true;
      unsubscribeProgress();
      resizeTimers.forEach((timer) => window.clearTimeout(timer));
      if (handleResize) {
        window.removeEventListener('resize', handleResize);
        window.visualViewport?.removeEventListener('resize', handleResize);
      }
      mapInstance?.remove();
      setMap(null);
    };
  }, [handleMapFilter, updateSelectedPin]);

  // Handle locate-me button
  const handleLocate = useCallback(() => {
    if (!map) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        map.flyTo({ center: [longitude, latitude], zoom: 15, duration: 1000 });
      },
      () => {
        // ignore
      },
      { timeout: 10000 },
    );
  }, [map]);

  // Handle view from preview card
  const handleView = useCallback(
    (id: string, kind: 'manhole' | 'stamp', colors?: string[]) => {
      if (kind === 'manhole') {
        navigate(`/manholes/${id}`);
      } else if (colors && colors.length > 1) {
        navigate(`/stamps/multi/${id}`);
      } else {
        navigate(`/stamps/single/${id}`);
      }
      updateSelectedPin(null);
      setPreview(null);
    },
    [navigate, updateSelectedPin],
  );

  // Handle scan from preview card
  const handleScan = useCallback(
    (id: string, kind: 'manhole' | 'stamp', color?: string) => {
      if (kind === 'manhole') {
        navigate(`/scan/manhole/${id}`);
      } else if (color) {
        navigate(`/scan/stamp/${id}/${color}`);
      } else {
        navigate(`/scan/stamp/${id}`);
      }
      updateSelectedPin(null);
      setPreview(null);
    },
    [navigate, updateSelectedPin],
  );

  // Handle ?focus= parameter - fly to item and open preview card
  useEffect(() => {
    if (!map) return;

    const params = new URLSearchParams(search);
    const focus = params.get('focus');
    if (!focus) return;

    const [type, id] = focus.split(':');
    if ((type !== 'manhole' && type !== 'stamp') || !id) return;

    const pin = pinMarkersRef.current.get(id);
    if (!pin) return;

    // Ensure the focused pin is visible even if a filter is active.
    if (mapFilter !== 'all' && mapFilter !== pin.kind) {
      handleMapFilter('all');
    }

    const coords = pin.marker.getLngLat();
    map.flyTo({ center: [coords.lng, coords.lat], zoom: 15, duration: 1000 });
    updateSelectedPin(pin.id);

    setPreview({
      id: pin.id,
      kind: pin.kind,
      name: pin.name,
      prefectureCode: pin.prefectureCode,
      collected: pin.collected,
      captured: pin.captured,
      total: pin.total,
      colors: pin.colors,
    });
  }, [map, search, markersVersion, handleMapFilter, mapFilter, updateSelectedPin]);

  return (
    <div className={styles.mapScreen}>
      <div className={styles.mapCanvas} ref={mapRef} />

      {(tilesUnavailable || downloadProgress) && (
        <div className={styles.mapNote} role="status" aria-live="polite">
          {tilesUnavailable
            ? t('map.tiles_unavailable')
            : downloadProgress?.total
              ? t('map.downloading', {
                  percent: Math.min(
                    99,
                    Math.floor((downloadProgress.loaded / downloadProgress.total) * 100),
                  ),
                })
              : t('map.downloadingNoSize')}
        </div>
      )}

      {map && (
        <>
          {/* Chip row */}
          <div className={styles.mapChips}>
            <button
              className={`chip ${mapFilter === 'all' ? 'chip--selected' : ''}`}
              onClick={() => handleMapFilter('all')}
              aria-label={t('filter.all')}
            >
              {t('filter.all')}
            </button>
            <button
              className={`chip ${mapFilter === 'manhole' ? 'chip--selected' : ''}`}
              onClick={() => handleMapFilter('manhole')}
              aria-label={t('collection.manholeCovers')}
            >
              蓋&nbsp;{t('collection.manholeCovers')}
            </button>
            <button
              className={`chip ${mapFilter === 'stamp' ? 'chip--selected' : ''}`}
              onClick={() => handleMapFilter('stamp')}
              aria-label={t('collection.stamps')}
            >
              印&nbsp;{t('collection.stamps')}
            </button>
          </div>

          {/* Locate-me button */}
          <button
            className="icon-btn"
            onClick={handleLocate}
            aria-label={t('common.locate_me')}
          >
            <span className="sr-only">{t('common.locate_me')}</span>
          </button>

          {/* Preview card (pin info on click) */}
          {preview && (
            <MapPreviewCard
              feature={preview}
              onClose={() => {
                updateSelectedPin(null);
                setPreview(null);
              }}
              onView={handleView}
              onScan={handleScan}
            />
          )}
        </>
      )}
    </div>
  );
}

export default MapScreen;
