export type Lang = 'en' | 'fr';
export type StampColor = 'red' | 'yellow' | 'green' | 'blue' | 'purple';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface LocalizedText {
  en?: string;
  fr?: string;
  ja?: string;
  jaKana?: string;
}

export interface ItemBase {
  id: string;
  names: LocalizedText;
  prefectureCode: string;
  city: LocalizedText;
  postalCode?: string;
  location: LatLng;
  description: LocalizedText;
  retired?: boolean;
  searchText?: string;
}

export interface ManholeCover extends ItemBase {
  kind: 'manhole';
  anecdote?: LocalizedText;
}

export interface SingleColorStamp extends ItemBase {
  kind: 'stamp-single';
  funFact?: LocalizedText;
  ink: string;
}

export interface MultiColorStamp extends ItemBase {
  kind: 'stamp-multi';
  funFact?: LocalizedText;
  colors: StampColor[];
}

export type Item = ManholeCover | SingleColorStamp | MultiColorStamp;

export interface Capture {
  key: string;
  itemId: string;
  color?: StampColor;
  takenAt: string;
  fullBlob: Blob;
  displayBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
}

export type CollectionStatus = 'not_started' | 'in_progress' | 'completed';

export interface CaptureKeyParts {
  type: 'manhole' | 'stamp';
  itemId: string;
  color?: StampColor;
}

export function captureKeyFor(itemId: string, kind: Item['kind'], color?: StampColor): string {
  if (kind === 'manhole') return `manhole:${itemId}`;
  if (kind === 'stamp-single') return `stamp:${itemId}`;
  return `stamp:${itemId}:${color}`;
}

export function parseCaptureKey(key: string): CaptureKeyParts {
  const [type, itemId, color] = key.split(':');
  return {
    type: type as 'manhole' | 'stamp',
    itemId,
    color: color as StampColor | undefined,
  };
}

export const STAMP_COLORS: StampColor[] = ['red', 'yellow', 'green', 'blue', 'purple'];

export const INK_LABELS: Record<StampColor, { en: string; fr: string }> = {
  red: { en: 'Red', fr: 'Rouge' },
  yellow: { en: 'Yellow', fr: 'Jaune' },
  green: { en: 'Green', fr: 'Vert' },
  blue: { en: 'Blue', fr: 'Bleu' },
  purple: { en: 'Purple', fr: 'Violet' },
};
