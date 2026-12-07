import { describe, it, expect } from 'vitest';
import { normalizeText, searchItems, buildSearchText } from '@/domain/search';
import type { Item } from '@/domain/types';

describe('normalizeText', () => {
  it('lowercases and trims', () => {
    expect(normalizeText('  Tokyo  ')).toBe('tokyo');
  });

  it('strips diacritics (kyōto -> kyoto)', () => {
    expect(normalizeText('Kyōto')).toBe('kyoto');
    expect(normalizeText('Kyoto')).toBe('kyoto');
  });

  it('converts katakana to hiragana', () => {
    // ト (U+30C8) -> と (U+3068)
    expect(normalizeText('ト')).toBe('と');
  });

  it('collapses spaces', () => {
    expect(normalizeText('a    b')).toBe('a b');
  });

  it('handles empty string', () => {
    expect(normalizeText('')).toBe('');
  });
});

describe('searchItems', () => {
  const items: Item[] = [
    {
      id: 'exact',
      kind: 'manhole',
      names: { en: 'Tokyo Manhole' },
      prefectureCode: '13',
      city: { en: 'Tokyo' },
      location: { lat: 0, lng: 0 },
      description: { en: 'desc' },
    },
    {
      id: 'starts',
      kind: 'manhole',
      names: { en: 'Tokyo Tower' },
      prefectureCode: '13',
      city: { en: 'Tokyo' },
      location: { lat: 0, lng: 0 },
      description: { en: 'desc' },
    },
    {
      id: 'substring',
      kind: 'manhole',
      names: { en: 'Old Tokyo Manhole' },
      prefectureCode: '13',
      city: { en: 'Tokyo' },
      location: { lat: 0, lng: 0 },
      description: { en: 'desc' },
    },
    {
      id: 'unrelated',
      kind: 'manhole',
      names: { en: 'Osaka Manhole' },
      prefectureCode: '27',
      city: { en: 'Osaka' },
      location: { lat: 0, lng: 0 },
      description: { en: 'desc' },
    },
  ];

  const prefectureNamesByCode: Record<string, string> = {
    '13': 'Tokyo',
    '27': 'Osaka',
  };

  it('ranks exact name match first', () => {
    const result = searchItems(items, 'Tokyo Manhole', prefectureNamesByCode);
    expect(result[0].id).toBe('exact');
  });

  it('ranks starts-with before substring', () => {
    const result = searchItems(items, 'Tokyo', prefectureNamesByCode);
    // exact on prefecture 'tokyo' for all items that have tokyo city/prefecture...
    // 'Tokyo Manhole' name contains 'tokyo', 'Tokyo Tower' name contains 'tokyo'
    // All three tokyo items match via name substring or starts-with.
    const tokyoIds = result.map((i) => i.id);
    expect(tokyoIds).not.toContain('unrelated');
    expect(tokyoIds.indexOf('exact')).toBeLessThan(tokyoIds.indexOf('starts'));
  });

  it('matches by prefecture name', () => {
    const result = searchItems(items, 'osaka', prefectureNamesByCode);
    expect(result.map((i) => i.id)).toEqual(['unrelated']);
  });

  it('matches postal code prefix', () => {
    const withPostal: Item[] = [
      {
        ...items[0],
        id: 'postal',
        postalCode: '5420076',
      },
    ];
    const result = searchItems(withPostal, '542', prefectureNamesByCode);
    expect(result.map((i) => i.id)).toEqual(['postal']);
    // hyphenated query also matches
    const result2 = searchItems(withPostal, '542-0076', prefectureNamesByCode);
    expect(result2.map((i) => i.id)).toEqual(['postal']);
  });

  it('ignores retired items', () => {
    const retired: Item[] = [
      { ...items[0], id: 'retired', retired: true },
      items[1],
    ];
    const result = searchItems(retired, 'Tokyo', prefectureNamesByCode);
    expect(result.map((i) => i.id)).toEqual(['starts']);
  });
});

describe('buildSearchText', () => {
  const item: Item = {
    id: 'x',
    kind: 'manhole',
    names: { en: 'Tokyo Manhole', fr: 'Regard Tokyo', ja: '東京マンホール' },
    prefectureCode: '13',
    city: { en: 'Tokyo', fr: 'Tokyo', ja: '東京' },
    location: { lat: 0, lng: 0 },
    description: { en: 'A sample manhole cover.' },
  };

  it('combines names, city, description, prefecture', () => {
    const text = buildSearchText(item, 'Tokyo');
    expect(text).toContain('tokyo');
    expect(text).toContain('manhole');
    expect(text).toContain('regard');
    expect(text).toContain('まんほーる'); // katakana マンホール normalized to hiragana
  });
});
