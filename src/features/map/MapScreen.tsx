/**
 * MapScreen (AGENTS.md section 7).
 *
 * Full-bleed MapLibre GL JS map with PMTiles basemap. One GeoJSON source
 * with clustering drives all pins (no DOM markers). Manhole pins are pink
 * (#977dc4), stamp pins are lavender (#7B5EC7); collected = filled circle
 * with white ring, not collected = white fill with coloured stroke.
 *
 * Clicking a pin opens its preview card (name, prefecture/city, status,
 * View and Scan buttons). Locate-me button does a one-shot geolocation.
 * Online-only in the MVP.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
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

export function MapScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const mapRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const [preview, setPreview] = useState<MapPointFeature | null>(null);

  const addLayers = useCallback((mapInstance: maplibregl.Map) => {
    const pink = '#977dc4';
    const lavender = '#7B5EC7';

    // Uncollected points: white fill with coloured stroke
    mapInstance.addLayer({
      id: 'item-point-uncollected',
      type: 'circle',
      source: 'items',
      filter: [
        'all',
        ['==', ['$type', 'Point']],
        ['!', ['get', 'collected']],
        ['!', ['has', 'cluster']],
      ] as unknown as maplibregl.FilterSpecification,
      paint: {
        'circle-color': '#FFFFFF',
        'circle-radius': 7,
        'circle-stroke-width': 2,
        'circle-stroke-color': [
          'case',
          ['==', ['get', 'kind'], 'manhole'],
          pink,
          lavender,
        ],
        'circle-opacity': 0.9,
      },
    });

    // Collected points: filled circle with white ring
    mapInstance.addLayer({
      id: 'item-point-collected',
      type: 'circle',
      source: 'items',
      filter: [
        'all',
        ['==', ['$type', 'Point']],
        ['==', ['get', 'collected'], true],
        ['!', ['has', 'cluster']],
      ] as unknown as maplibregl.FilterSpecification,
      paint: {
        'circle-color': [
          'case',
          ['==', ['get', 'kind'], 'manhole'],
          pink,
          lavender,
        ],
        'circle-radius': 7,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#FFFFFF',
        'circle-opacity': 0.9,
      },
    });

    // Clusters
    mapInstance.addLayer({
      id: 'clusters',
      type: 'circle',
      source: 'items',
      filter: ['has', 'cluster'],
      paint: {
        'circle-color': pink,
        'circle-radius': [
          'step',
          ['get', 'point_count'],
          20,
          10,
          25,
          25,
          30,
        ],
        'circle-opacity': 0.8,
      },
    });

    // Cluster count labels
    mapInstance.addLayer({
      id: 'cluster-count',
      type: 'symbol',
      source: 'items',
      filter: ['has', 'cluster'],
      layout: {
        'text-field': '{point_count_abbreviated}',
        'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
        'text-size': 12,
      },
      paint: {
        'text-color': '#FFFFFF',
      },
    });
  }, []);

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

        addLayers(mapInstance);
      });

      // Map click - close preview if clicking empty map
      mapInstance.on('click', (e) => {
        const features = mapInstance.queryRenderedFeatures(e.point, {
          layers: ['item-point-collected', 'item-point-uncollected', 'clusters'],
        });
        if (!features || features.length === 0) {
          setPreview(null);
        }
      });

      // Feature click - open preview card with pin info
      mapInstance.on('click', 'item-point-collected', (e) => {
        const features = e.features;
        if (!features || features.length === 0) return;
        const feature = features[0] as maplibregl.GeoJSONFeature;
        setPreview({
          id: feature.properties.id as string,
          kind: feature.properties.kind as 'manhole' | 'stamp',
          name: feature.properties.name as string,
          prefectureCode: feature.properties.prefectureCode as string,
          collected: feature.properties.collected as boolean,
          captured: feature.properties.captured as number,
          total: feature.properties.total as number,
          colors: feature.properties.colors as string[] | undefined,
        });
      });

      mapInstance.on('click', 'item-point-uncollected', (e) => {
        const features = e.features;
        if (!features || features.length === 0) return;
        const feature = features[0] as maplibregl.GeoJSONFeature;
        setPreview({
          id: feature.properties.id as string,
          kind: feature.properties.kind as 'manhole' | 'stamp',
          name: feature.properties.name as string,
          prefectureCode: feature.properties.prefectureCode as string,
          collected: feature.properties.collected as boolean,
          captured: feature.properties.captured as number,
          total: feature.properties.total as number,
          colors: feature.properties.colors as string[] | undefined,
        });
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
  }, [addLayers]);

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

  return (
    <div className={styles.mapScreen}>
      <div className={styles.mapCanvas} ref={mapRef} />

      {map && (
        <>
          {/* Chip row */}
          <div className={styles.mapChips}>
            <button
              className={`chip ${'chip--selected'}`}
              onClick={() => {}}
              aria-label={t('filter.all')}
            >
              {t('filter.all')}
            </button>
            <button
              className="chip"
              onClick={() => {}}
              aria-label={t('collection.manholeCovers')}
            >
              {t('collection.manholeCovers')}
            </button>
            <button
              className="chip"
              onClick={() => {}}
              aria-label={t('collection.stamps')}
            >
              {t('collection.stamps')}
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
