import Dexie from 'dexie';
import type { Table } from 'dexie';
import type { Item, Capture, Lang } from '@/domain/types';

export interface MetaRow {
  key: string;
  value: string;
}

export class TabiHiroiDB extends Dexie {
  items!: Table<Item, string>;
  captures!: Table<Capture, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super('TabiHiroiDB');
    this.version(1).stores({
      items: 'id,kind,prefectureCode,postalCode,searchText',
      captures: 'key,itemId,takenAt',
      meta: 'key',
    });
  }
}

export const db = new TabiHiroiDB();

// Meta helpers (lang, tipsSeen, catalogueVersion, catalogueEtag, catalogueCheckedAt, schemaVersion)
export async function getMeta(key: string): Promise<string | undefined> {
  const row = await db.meta.get(key);
  return row?.value;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}

export async function getLang(): Promise<Lang> {
  const value = await getMeta('lang');
  return (value === 'fr' ? 'fr' : 'en') as Lang;
}

export async function setLang(lang: Lang): Promise<void> {
  await setMeta('lang', lang);
}
