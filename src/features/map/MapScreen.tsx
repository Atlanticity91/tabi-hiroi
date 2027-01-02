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
import { mapStyle } from '@/map/mapStyle';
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

function createPinElement(kind: 'manhole' | 'stamp', collected: boolean): HTMLElement {
  const el = document.createElement('div');
  el.className = `pin pin-${kind === 'manhole' ? 'manhole' : 'stamp'}`;
  el.style.position = 'absolute';
  el.style.width = '32px';
  el.style.height = '32px';
  el.style.borderRadius = '50% 50% 50% 0';
  el.style.transform = 'rotate(-45deg)';
  el.style.cursor = 'pointer';
  el.style.zIndex = '50';
  el.style.background = collected ? '#977dc4' : '#7B5EC7';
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

  const pinMarkersRef = useRef<Map<string, PinMarker>>(new Map());

  // Apply map filter to DOM markers
  const handleMapFilter = useCallback(
    (kind: 'all' | 'manhole' | 'stamp') => {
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

  // Create MapLibre map instance once container is mounted
  useEffect(() => {
    if (!mapRef.current) return;

    const mapInstance = new maplibregl.Map({
      container: mapRef.current,
      style: mapStyle,
      center: TOKYO_CENTER,
      zoom: INITIAL_ZOOM,
      hash: false,
      interactive: true,
      pitch: 0,
      touchZoomRotate: false,
    });

    setMap(mapInstance);

    mapInstance.on('load', () => {
      // Build and add GeoJSON source (the pins)
      buildItemsGeoJSON().then((geoJSON) => {
        mapInstance.addSource('items', {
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
          mapInstance.fitBounds(bounds, { padding: 40, duration: 0 });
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
            .addTo(mapInstance);

          marker.getElement().addEventListener('click', (e) => {
            e.stopPropagation();
            // Center map on clicked pin
            mapInstance.flyTo({ center: coords, zoom: 15, duration: 500 });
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
        handleMapFilter(mapFilter);
        setMarkersVersion((v) => v + 1);
      });

      // Map click - close preview if clicking empty map
      mapInstance.on('click', () => {
        setPreview(null);
      });

      // Cluster click - zoom in
      mapInstance.on('click', 'clusters', (e) => {
        const features = mapInstance.queryRenderedFeatures(e.point, {
          layers: ['clusters'],
        });
        if (features && features.length > 0) {
          const zoom = (features[0].properties as { cluster_zoom?: number }).cluster_zoom as number;
          const coords = (features[0].geometry as unknown as { coordinates: [number, number] }).coordinates;
          mapInstance.flyTo({
            center: coords,
            zoom: zoom + 2,
            duration: 1000,
          });
        }
      });

      // Cluster mouseover - cursor pointer
      mapInstance.on('mouseenter', 'clusters', () => {
        mapInstance.getCanvas().style.cursor = 'pointer';
      });
      mapInstance.on('mouseleave', 'clusters', () => {
        mapInstance.getCanvas().style.cursor = '';
      });
    });

    return () => {
      mapInstance.remove();
      setMap(null);
    };
  }, [handleMapFilter]); // eslint-disable-line react-hooks/exhaustive-deps -- addLayers is stable; handleMapFilter handles mapFilter changes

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
      setPreview(null);
    },
    [navigate],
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
      setPreview(null);
    },
    [navigate],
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
  }, [map, search, markersVersion, handleMapFilter, mapFilter]);

  return (
    <div className={styles.mapScreen}>
      <div className={styles.mapCanvas} ref={mapRef} />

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
              onClose={() => setPreview(null)}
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
