/**
 * itemsGeoJson.ts (AGENTS.md section 7).
 *
 * Builds a single GeoJSON FeatureCollection from items + captures with
 * clustering on. Used as the one source for all map pins (no DOM markers).
 */

import type { Feature, FeatureCollection, Point } from 'geojson';
import {
  manholeCollected,
  singleStampCollected,
  multiStampProgress,
} from '@/domain/rules';
import { db } from '@/db/db';


interface ItemProperties {
  id: string;
  kind: 'manhole' | 'stamp';
  name: string;
  prefectureCode: string;
  collected: boolean;
  captured: number;
  total: number;
  colors?: string[];
}

/**
 * Builds a GeoJSON FeatureCollection from all non-retired items and their
 * captures. Each item becomes a Point feature with collection status in
 * properties. (AGENTS.md 7.3)
 */
export async function buildItemsGeoJSON(): Promise<FeatureCollection<Point, ItemProperties>> {
  const [items, captures] = await Promise.all([db.items.toArray(), db.captures.toArray()]);

  const features: Feature<Point, ItemProperties>[] = [];

  for (const item of items) {
    if (item.retired) continue;

    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    let collected: boolean;
    let captured: number;
    let total: number;
    let colors: string[] | undefined;

    if (item.kind === 'manhole') {
      const r = manholeCollected(itemCaptures);
      collected = r.collected;
      captured = r.captured;
      total = r.total;
    } else if (item.kind === 'stamp-single') {
      const r = singleStampCollected(itemCaptures);
      collected = r.collected;
      captured = r.captured;
      total = r.total;
    } else {
      // stamp-multi
      const r = multiStampProgress(item.colors, itemCaptures);
      collected = r.collected;
      captured = r.captured;
      total = r.total;
      colors = item.colors;
    }

    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [item.location.lng, item.location.lat],
      },
      properties: {
        id: item.id,
        kind: item.kind === 'manhole' ? 'manhole' : 'stamp',
        name: item.names.en ?? item.names.ja ?? '',
        prefectureCode: item.prefectureCode,
        collected,
        captured,
        total,
        ...(colors ? { colors } : {}),
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export default buildItemsGeoJSON;
