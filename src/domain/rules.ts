import type { Item, Capture, CollectionStatus, StampColor } from '@/domain/types';

export type CollectedResult = {
  collected: boolean;
  status: CollectionStatus;
  captured: number;
  total: number;
};

/** Manhole: collected <=> 1 capture. */
export function manholeCollected(captures: Capture[]): CollectedResult {
  const captured = captures.length;
  const collected = captured >= 1;
  return {
    collected,
    status: collected ? 'completed' : 'not_started',
    captured: Math.min(captured, 1),
    total: 1,
  };
}

/** Single-color stamp: collected <=> exactly one photo (`stamp:<id>`). */
export function singleStampCollected(captures: Capture[]): CollectedResult {
  const captured = captures.length;
  const collected = captured === 1;
  return {
    collected,
    status: collected ? 'completed' : captured > 0 ? 'in_progress' : 'not_started',
    captured: Math.min(captured, 1),
    total: 1,
  };
}

/** Multi-color stamp: one photo per color. Progress = captured colors / colors.length. */
export function multiStampProgress(
  colors: StampColor[],
  captures: Capture[],
): CollectedResult {
  const capturedColors = new Set(
    captures.map((c) => c.color).filter((c): c is StampColor => c !== undefined),
  );
  const captured = capturedColors.size;
  const total = colors.length;
  const collected = captured === total;
  const status: CollectionStatus =
    captured === 0 ? 'not_started' : collected ? 'completed' : 'in_progress';
  return { collected, status, captured, total };
}

/** Overall progress: (collected manholes + completed stamps) / (all non-retired items).
 * A multi-color stamp counts once. */
export interface OverallProgress {
  collectedManholes: number;
  completedStamps: number;
  totalItems: number;
  progress: number; // 0..1
}

export function computeOverallProgress(
  items: Item[],
  captures: Capture[],
): OverallProgress {
  const nonRetired = items.filter((i) => !i.retired);
  const totalItems = nonRetired.length;

  let collectedManholes = 0;
  let completedStamps = 0;

  for (const item of nonRetired) {
    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    if (item.kind === 'manhole') {
      if (manholeCollected(itemCaptures).collected) collectedManholes += 1;
    } else if (item.kind === 'stamp-single') {
      if (singleStampCollected(itemCaptures).collected) completedStamps += 1;
    } else {
      // stamp-multi: counts once when completed
      if (multiStampProgress(item.colors, itemCaptures).collected) completedStamps += 1;
    }
  }

  const progress = totalItems === 0 ? 0 : (collectedManholes + completedStamps) / totalItems;

  return { collectedManholes, completedStamps, totalItems, progress };
}
