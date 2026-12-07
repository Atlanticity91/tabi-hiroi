/**
 * Temporary store for a captured photo awaiting validation.
 * Lives only in memory during the scan → review → validate flow.
 */
export interface PendingCapture {
  itemId: string;
  kind: 'manhole' | 'stamp';
  color?: string;
  takenAt: string;
  fullBlob: Blob; // with overlay
  displayBlob: Blob; // clean, 1024px
  thumbBlob: Blob; // clean, 320px square
  width: number;
  height: number;
}

let pending: PendingCapture | null = null;

export function setPending(capture: PendingCapture) {
  pending = capture;
}

export function getPending(): PendingCapture | null {
  return pending;
}

export function clearPending() {
  pending = null;
}
