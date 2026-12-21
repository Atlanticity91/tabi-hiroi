import { db, getMeta, setMeta } from './db';
import type { Item, Capture } from '@/domain/types';

// ---- Items ----

export async function getItems(): Promise<Item[]> {
  return db.items.toArray();
}

export async function getItem(id: string): Promise<Item | undefined> {
  return db.items.get(id);
}

export async function getItemsByKind(kind: Item['kind']): Promise<Item[]> {
  return db.items.where('kind').equals(kind).toArray();
}

export async function getItemsByPrefecture(prefectureCode: string): Promise<Item[]> {
  return db.items.where('prefectureCode').equals(prefectureCode).toArray();
}

export async function putItem(item: Item): Promise<void> {
  await db.items.put(item);
}

export async function putItems(items: Item[]): Promise<void> {
  await db.items.bulkPut(items);
}

export async function deleteItem(id: string): Promise<void> {
  await db.items.delete(id);
}

// ---- Captures ----

export async function getCaptures(): Promise<Capture[]> {
  return db.captures.toArray();
}

export async function getCapture(key: string): Promise<Capture | undefined> {
  return db.captures.get(key);
}

export async function getCapturesForItem(itemId: string): Promise<Capture[]> {
  return db.captures.where('itemId').equals(itemId).toArray();
}

export async function putCapture(capture: Capture): Promise<void> {
  const existingCount = await db.captures.count();
  await db.captures.put(capture);

  // Request persistent storage on first capture (AGENTS.md 4.4)
  if (existingCount === 0 && 'storage' in navigator) {
    await navigator.storage.persist();
  }
}

export async function deleteCapture(key: string): Promise<void> {
  await db.captures.delete(key);
}

// ---- First-run seed ----

export async function isFirstRun(): Promise<boolean> {
  const version = await getMeta('schemaVersion');
  return version === undefined;
}

export async function seedCatalogue(items: Item[]): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    await db.items.bulkAdd(items);
  });
  await setMeta('schemaVersion', '1');
}
