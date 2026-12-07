export const NEARBY_RADIUS_M = 2000;
export const NEARBY_LIMIT = 5;

export interface NearbyItem {
  lat: number;
  lng: number;
  id: string;
  kind: 'manhole' | 'stamp';
  name: string;
  distanceM: number;
}

/** Haversine distance in meters between two WGS84 points. */
export function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000; // earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/** Compute the nearest N items within NEARBY_RADIUS_M. */
export function nearestItems(
  items: Array<{ lat: number; lng: number; id: string; kind: string; name: string }>,
  userLat: number,
  userLng: number,
): NearbyItem[] {
  return items
    .map((item) => ({
      ...item,
      distanceM: haversineM(userLat, userLng, item.lat, item.lng),
    }))
    .filter((item) => item.distanceM <= NEARBY_RADIUS_M)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, NEARBY_LIMIT)
    .map(({ lat, lng, id, kind, name, distanceM }) => ({
      lat,
      lng,
      id,
      kind: kind as 'manhole' | 'stamp',
      name,
      distanceM,
    }));
}
