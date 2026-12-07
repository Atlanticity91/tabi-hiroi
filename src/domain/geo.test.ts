import { describe, it, expect } from 'vitest';
import { haversineM, nearestItems, NEARBY_RADIUS_M, NEARBY_LIMIT } from '@/domain/geo';

describe('haversineM', () => {
  it('returns 0 for the same point', () => {
    expect(haversineM(35.6812, 139.7671, 35.6812, 139.7671)).toBeCloseTo(0, 0);
  });

  it('approximates the Tokyo -> Osaka distance (~400 km)', () => {
    const d = haversineM(35.6812, 139.7671, 34.6937, 135.5023);
    expect(d).toBeGreaterThan(350_000);
    expect(d).toBeLessThan(500_000);
  });

  it('is symmetric', () => {
    const a = haversineM(35.6812, 139.7671, 34.6937, 135.5023);
    const b = haversineM(34.6937, 135.5023, 35.6812, 139.7671);
    expect(a).toBeCloseTo(b, 0);
  });
});

describe('nearestItems', () => {
  const user = { lat: 35.6812, lng: 139.7671 }; // Tokyo Station

  const items = [
    { id: 'a', kind: 'manhole', name: 'Near', lat: 35.6812, lng: 139.7671 }, // 0 m
    { id: 'b', kind: 'stamp', name: 'Mid', lat: 35.7, lng: 139.77 }, // ~2 km
    { id: 'c', kind: 'manhole', name: 'Far', lat: 34.6937, lng: 135.5023 }, // Osaka ~400 km
    { id: 'd', kind: 'stamp', name: 'Close2', lat: 35.685, lng: 139.768 }, // ~400 m
    { id: 'e', kind: 'manhole', name: 'Close3', lat: 35.679, lng: 139.766 }, // ~250 m
    { id: 'f', kind: 'stamp', name: 'Close4', lat: 35.683, lng: 139.769 }, // ~300 m
    { id: 'g', kind: 'manhole', name: 'Close5', lat: 35.684, lng: 139.77 }, // ~350 m
    { id: 'h', kind: 'stamp', name: 'Close6', lat: 35.686, lng: 139.771 }, // ~600 m
  ];

  it('returns only items within NEARBY_RADIUS_M', () => {
    const result = nearestItems(items, user.lat, user.lng);
    expect(result.every((i) => i.distanceM <= NEARBY_RADIUS_M)).toBe(true);
    expect(result.some((i) => i.id === 'c')).toBe(false); // Osaka is far
  });

  it('limits to NEARBY_LIMIT items', () => {
    const result = nearestItems(items, user.lat, user.lng);
    expect(result.length).toBeLessThanOrEqual(NEARBY_LIMIT);
  });

  it('sorts by distance ascending', () => {
    const result = nearestItems(items, user.lat, user.lng);
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i].distanceM).toBeGreaterThanOrEqual(result[i - 1].distanceM);
    }
  });

  it('returns the closest item first', () => {
    const result = nearestItems(items, user.lat, user.lng);
    expect(result[0].id).toBe('a'); // 0 m
  });
});
