import type { Item } from '@/domain/types';

/** Normalize text for search: NFKC -> lowercase -> strip diacritics ->
 *  katakana to hiragana -> trim and collapse spaces. */
export function normalizeText(s: string): string {
  if (!s) return '';
  return s
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip combining marks (diacritics)
    .replace(/[\u30a1-\u30f6]/gu, (ch) => {
      // katakana -> hiragana (shift U+30A1-30F6 by -0x60)
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Build the precomputed searchText for an item. */
export function buildSearchText(item: Item, prefectureName: string): string {
  const parts: string[] = [];
  const add = (t?: LocalizedText) => {
    if (!t) return;
    for (const v of Object.values(t)) {
      if (v) parts.push(v);
    }
  };
  add(item.names);
  add(item.city);
  add(item.description);
  if (item.kind === 'manhole' && item.anecdote) add(item.anecdote);
  if (item.kind === 'stamp-single' && item.funFact) add(item.funFact);
  if (item.kind === 'stamp-multi' && item.funFact) add(item.funFact);
  parts.push(prefectureName);
  if (item.postalCode) parts.push(item.postalCode.replace(/-/g, ''));
  return parts.map((p) => normalizeText(p)).join(' ');
}

export interface SearchResult {
  item: Item;
  rank: number; // 0 = exact, 1 = startsWith, 2 = substring
}

export function searchItems(
  items: Item[],
  query: string,
  prefectureNamesByCode: Record<string, string>,
): Item[] {
  const q = normalizeText(query);
  if (!q) return items.slice();

  const postalPrefix = /^\d{3,}$/.test(q.replace(/-/g, '')) ? q.replace(/-/g, '') : null;

  const results: SearchResult[] = [];

  for (const item of items) {
    if (item.retired) continue;

    const pName = prefectureNamesByCode[item.prefectureCode] ?? '';
    const displayName = item.names.en ?? item.names.ja ?? '';
    const cityName = item.city.en ?? item.city.ja ?? '';
    const nName = normalizeText(displayName);
    const nCity = normalizeText(cityName);
    const nPref = normalizeText(pName);
    const nPostal = (item.postalCode ?? '').replace(/-/g, '');

    let rank: number | null = null;

    // Exact name match
    if (nName === q) {
      rank = 0;
    }
    // Postal code prefix
    else if (postalPrefix && nPostal.startsWith(postalPrefix)) {
      rank = 1;
    }
    // Prefecture name match
    else if (nPref === q || nPref.startsWith(q)) {
      rank = 1;
    }
    // City match
    else if (nCity === q || nCity.startsWith(q)) {
      rank = 1;
    }
    // Name starts-with
    else if (nName.startsWith(q)) {
      rank = 1;
    }
    // Any substring match (name, city, prefecture, postal)
    else if (
      nName.includes(q) ||
      nCity.includes(q) ||
      nPref.includes(q) ||
      (postalPrefix && nPostal.startsWith(postalPrefix))
    ) {
      rank = 2;
    }

    if (rank !== null) {
      results.push({ item, rank });
    }
  }

  // Sort: exact first, then starts-with, then substring; stable within rank
  results.sort((a, b) => a.rank - b.rank);

  return results.map((r) => r.item);
}

type LocalizedText = { en?: string; fr?: string; ja?: string; jaKana?: string };
