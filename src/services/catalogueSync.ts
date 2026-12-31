/**
 * Catalogue sync (AGENTS.md section 8.1).
 *
 * Downloads the remote catalogue JSON from VITE_CATALOGUE_URL and upserts
 * items into IndexedDB. Runs on app start (when online), on the `online`
 * event (at most once per 24 h), and on demand from Profile.
 *
 * Remote shape (validated with zod):
 *   { schemaVersion: number, catalogueVersion: number, updatedAt: string, items: Item[] }
 *
 * Upserts by `id` in one Dexie transaction, rebuilds `searchText` for
 * changed items. Items missing upstream are flagged `retired: true` but
 * are never deleted if the user has a capture. Captures are never touched.
 * Network failures are silent except reported to the caller.
 */

import { z } from 'zod';
import { db } from '@/db/db';
import { getMeta, setMeta } from '@/db/db';
import type { Item, ItemBase } from '@/domain/types';

const CATALOGUE_URL = import.meta.env.VITE_CATALOGUE_URL;

const CATALOGUE_VERSION_KEY = 'catalogueVersion';
const CATALOGUE_ETAG_KEY = 'catalogueEtag';
const CATALOGUE_CHECKED_KEY = 'catalogueCheckedAt';

const REMOTE_CATALOGUE_SCHEMA = z.object({
  schemaVersion: z.number(),
  catalogueVersion: z.number(),
  updatedAt: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(['manhole', 'stamp-single', 'stamp-multi']),
      names: z.object({
        en: z.string().optional(),
        fr: z.string().optional(),
        ja: z.string().optional(),
        jaKana: z.string().optional(),
      }),
      prefectureCode: z.string(),
      city: z.object({
        en: z.string().optional(),
        fr: z.string().optional(),
        ja: z.string().optional(),
        jaKana: z.string().optional(),
      }),
      postalCode: z.string().optional(),
      location: z.object({
        lat: z.number(),
        lng: z.number(),
      }),
      description: z.object({
        en: z.string().optional(),
        fr: z.string().optional(),
        ja: z.string().optional(),
        jaKana: z.string().optional(),
      }),
      retired: z.boolean().optional(),
      searchText: z.string().optional(),
      anecdote: z.object({
        en: z.string().optional(),
        fr: z.string().optional(),
        ja: z.string().optional(),
        jaKana: z.string().optional(),
      }).optional(),
      funFact: z.object({
        en: z.string().optional(),
        fr: z.string().optional(),
        ja: z.string().optional(),
        jaKana: z.string().optional(),
      }).optional(),
      ink: z.string().optional(),
      colors: z.array(z.enum(['red', 'yellow', 'green', 'blue', 'purple'])).optional(),
    }),
  ),
});

type RemoteItem = z.infer<typeof REMOTE_CATALOGUE_SCHEMA>['items'][number];

/**
 * Normalise text for search indexing (AGENTS.md 8.2).
 */
function normalizeText(s: string): string {
  return s
    .normalize('NFKD')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Build searchText for an item (AGENTS.md 8.2).
 */
function buildSearchText(item: ItemBase): string {
  const parts: string[] = [];
  if (item.names.en) parts.push(item.names.en);
  if (item.names.ja) parts.push(item.names.ja);
  if (item.names.fr) parts.push(item.names.fr);
  if (item.names.jaKana) parts.push(item.names.jaKana);
  if (item.city.en) parts.push(item.city.en);
  if (item.city.ja) parts.push(item.city.ja);
  if (item.city.fr) parts.push(item.city.fr);
  if (item.postalCode) parts.push(item.postalCode.replace('-', ''));
  return parts.map((p) => normalizeText(p)).join(' ');
}

/**
 * Convert a remote catalogue item to a local Item, rebuilding searchText.
 */
function remoteToItem(remote: RemoteItem): Item {
  const base: ItemBase = {
    id: remote.id,
    names: {
      en: remote.names.en,
      fr: remote.names.fr,
      ja: remote.names.ja,
      jaKana: remote.names.jaKana,
    },
    prefectureCode: remote.prefectureCode,
    city: {
      en: remote.city.en,
      fr: remote.city.fr,
      ja: remote.city.ja,
      jaKana: remote.city.jaKana,
    },
    postalCode: remote.postalCode,
    location: remote.location,
    description: remote.description ?? {},
    searchText: buildSearchText({
      ...remote,
      names: remote.names,
      city: remote.city,
      postalCode: remote.postalCode,
    } as ItemBase),
    retired: remote.retired,
  };

  if (remote.kind === 'manhole') {
    return { ...base, kind: 'manhole', anecdote: remote.anecdote };
  }
  if (remote.kind === 'stamp-single') {
    return {
      ...base,
      kind: 'stamp-single',
      funFact: remote.funFact,
      ink: remote.ink ?? '',
    };
  }
  return {
    ...base,
    kind: 'stamp-multi',
    funFact: remote.funFact,
    colors: remote.colors ?? [],
  };
}

/**
 * Fetch the remote catalogue, validate it, and upsert items into IndexedDB.
 * Returns { updated, checked, error } where `updated` is the number of items
 * inserted/updated and `checked` is the ISO timestamp of the check.
 */
export async function syncCatalogue(): Promise<{
  updated: number;
  checked: string;
  error?: string;
}> {
  if (!CATALOGUE_URL) {
    return { updated: 0, checked: new Date().toISOString(), error: 'VITE_CATALOGUE_URL not set' };
  }

  const etag = await getMeta(CATALOGUE_ETAG_KEY);

  let response: Response;
  try {
    response = await fetch(CATALOGUE_URL, {
      headers: etag ? { 'If-None-Match': etag } : {},
    });
  } catch {
    return { updated: 0, checked: new Date().toISOString(), error: 'Network error' };
  }

  // 304 Not Modified — nothing changed
  if (response.status === 304) {
    return {
      updated: 0,
      checked: new Date().toISOString(),
    };
  }

  if (!response.ok) {
    return {
      updated: 0,
      checked: new Date().toISOString(),
      error: `HTTP ${response.status}`,
    };
  }

  const newEtag = response.headers.get('ETag');
  if (newEtag) {
    await setMeta(CATALOGUE_ETAG_KEY, newEtag);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { updated: 0, checked: new Date().toISOString(), error: 'Invalid JSON' };
  }

  const parsed = REMOTE_CATALOGUE_SCHEMA.safeParse(body);
  if (!parsed.success) {
    return { updated: 0, checked: new Date().toISOString(), error: 'Invalid catalogue format' };
  }

  const { items: remoteItems, catalogueVersion } = parsed.data;

  await db.transaction('rw', db.items, async () => {
    // Upsert all remote items
    const remoteIds = new Set<string>();
    for (const remote of remoteItems) {
      const item = remoteToItem(remote);
      await db.items.put(item);
      remoteIds.add(item.id);
    }

    // Flag items missing upstream as retired (unless the user has a capture)
    const localItems = await db.items.toArray();
    for (const local of localItems) {
      if (!remoteIds.has(local.id) && !local.retired) {
        const hasCapture = await db.captures.where('itemId').equals(local.id).count();
        if (hasCapture === 0) {
          await db.items.update(local.id, { retired: true });
        }
      }
    }
  });

  await setMeta(CATALOGUE_VERSION_KEY, String(catalogueVersion));
  await setMeta(CATALOGUE_CHECKED_KEY, new Date().toISOString());

  return { updated: remoteItems.length, checked: new Date().toISOString() };
}

/**
 * Check if the items table is empty (first launch, no catalogue yet).
 */
export async function isCatalogueEmpty(): Promise<boolean> {
  const count = await db.items.count();
  return count === 0;
}

/**
 * Check if the catalogue is due for an auto-check (more than 24 h since last check
 * OR no items in the DB yet — first launch).
 */
export async function isCatalogueUpdateDue(): Promise<boolean> {
  // First launch: no items in DB yet
  if (await isCatalogueEmpty()) return true;
  const checked = await getMeta(CATALOGUE_CHECKED_KEY);
  if (!checked) return true;
  const lastChecked = new Date(checked).getTime();
  const now = Date.now();
  return now - lastChecked > 24 * 60 * 60 * 1000;
}

/**
 * Get the stored catalogue version for display in Profile.
 */
export async function getCatalogueVersion(): Promise<string | undefined> {
  return getMeta(CATALOGUE_VERSION_KEY);
}

/**
 * Get the stored catalogue last-checked timestamp for display in Profile.
 */
export async function getCatalogueCheckedAt(): Promise<string | undefined> {
  return getMeta(CATALOGUE_CHECKED_KEY);
}
