import { describe, it, expect } from 'vitest';
import {
  manholeCollected,
  singleStampCollected,
  multiStampProgress,
  computeOverallProgress,
} from '@/domain/rules';
import { captureKeyFor, parseCaptureKey } from '@/domain/types';
import type { Item, Capture, StampColor } from '@/domain/types';

function makeCapture(
  key: string,
  itemId: string,
  color?: StampColor,
): Capture {
  return {
    key,
    itemId,
    color,
    takenAt: '2026-01-01T00:00:00Z',
    fullBlob: new Blob(['x']),
    displayBlob: new Blob(['x']),
    thumbBlob: new Blob(['x']),
    width: 100,
    height: 100,
  };
}

describe('captureKeyFor / parseCaptureKey', () => {
  it('encodes and decodes manhole keys', () => {
    const key = captureKeyFor('mh-1', 'manhole');
    expect(key).toBe('manhole:mh-1');
    expect(parseCaptureKey(key)).toEqual({ type: 'manhole', itemId: 'mh-1' });
  });

  it('encodes and decodes single-color stamp keys', () => {
    const key = captureKeyFor('st-1', 'stamp-single');
    expect(key).toBe('stamp:st-1');
    expect(parseCaptureKey(key)).toEqual({ type: 'stamp', itemId: 'st-1' });
  });

  it('encodes and decodes multi-color stamp keys', () => {
    const key = captureKeyFor('mt-1', 'stamp-multi', 'red');
    expect(key).toBe('stamp:mt-1:red');
    expect(parseCaptureKey(key)).toEqual({ type: 'stamp', itemId: 'mt-1', color: 'red' });
  });
});

describe('manholeCollected', () => {
  it('is false with no captures', () => {
    expect(manholeCollected([]).collected).toBe(false);
    expect(manholeCollected([]).status).toBe('not_started');
  });

  it('is true with one capture', () => {
    const r = manholeCollected([makeCapture('manhole:mh-1', 'mh-1')]);
    expect(r.collected).toBe(true);
    expect(r.status).toBe('completed');
    expect(r.captured).toBe(1);
    expect(r.total).toBe(1);
  });

  it('stays true when retaking replaces the capture', () => {
    const r = manholeCollected([
      makeCapture('manhole:mh-1', 'mh-1'),
      makeCapture('manhole:mh-1', 'mh-1'),
    ]);
    expect(r.collected).toBe(true);
    expect(r.captured).toBe(1);
  });
});

describe('singleStampCollected', () => {
  it('is false with no captures', () => {
    expect(singleStampCollected([]).collected).toBe(false);
  });

  it('is true with exactly one capture', () => {
    const r = singleStampCollected([makeCapture('stamp:st-1', 'st-1')]);
    expect(r.collected).toBe(true);
    expect(r.status).toBe('completed');
  });

  it('is not collected with two captures (exactly one photo required)', () => {
    const r = singleStampCollected([
      makeCapture('stamp:st-1', 'st-1'),
      makeCapture('stamp:st-1', 'st-1'),
    ]);
    expect(r.collected).toBe(false);
    expect(r.status).toBe('in_progress');
  });
});

describe('multiStampProgress', () => {
  it('is not_started with no captures', () => {
    const r = multiStampProgress(['red', 'yellow', 'green'], []);
    expect(r.status).toBe('not_started');
    expect(r.captured).toBe(0);
    expect(r.total).toBe(3);
    expect(r.collected).toBe(false);
  });

  it('is in_progress with partial captures', () => {
    const r = multiStampProgress(['red', 'yellow', 'green'], [
      makeCapture('stamp:mt-1:red', 'mt-1', 'red'),
    ]);
    expect(r.status).toBe('in_progress');
    expect(r.captured).toBe(1);
    expect(r.total).toBe(3);
  });

  it('is completed when every color captured, any order', () => {
    const r = multiStampProgress(['red', 'yellow', 'green'], [
      makeCapture('stamp:mt-1:green', 'mt-1', 'green'),
      makeCapture('stamp:mt-1:red', 'mt-1', 'red'),
      makeCapture('stamp:mt-1:yellow', 'mt-1', 'yellow'),
    ]);
    expect(r.status).toBe('completed');
    expect(r.captured).toBe(3);
    expect(r.total).toBe(3);
    expect(r.collected).toBe(true);
  });

  it('ignores duplicate captures for the same color', () => {
    const r = multiStampProgress(['red', 'blue'], [
      makeCapture('stamp:mt-1:red', 'mt-1', 'red'),
      makeCapture('stamp:mt-1:red', 'mt-1', 'red'),
      makeCapture('stamp:mt-1:blue', 'mt-1', 'blue'),
    ]);
    expect(r.status).toBe('completed');
    expect(r.captured).toBe(2);
  });
});

describe('computeOverallProgress', () => {
  const manhole: Item = {
    id: 'mh-1',
    kind: 'manhole',
    names: { en: 'M' },
    prefectureCode: '13',
    city: { en: 'T' },
    location: { lat: 0, lng: 0 },
    description: { en: 'd' },
  };
  const singleStamp: Item = {
    id: 'st-1',
    kind: 'stamp-single',
    names: { en: 'S' },
    prefectureCode: '13',
    city: { en: 'T' },
    location: { lat: 0, lng: 0 },
    description: { en: 'd' },
    ink: 'red',
  };
  const multiStamp: Item = {
    id: 'mt-1',
    kind: 'stamp-multi',
    names: { en: 'M' },
    prefectureCode: '13',
    city: { en: 'T' },
    location: { lat: 0, lng: 0 },
    description: { en: 'd' },
    colors: ['red', 'blue'],
  };

  it('returns zero progress with no items', () => {
    expect(computeOverallProgress([], [])).toEqual({
      collectedManholes: 0,
      completedStamps: 0,
      totalItems: 0,
      progress: 0,
    });
  });

  it('counts a collected manhole once', () => {
    const r = computeOverallProgress(
      [manhole],
      [makeCapture('manhole:mh-1', 'mh-1')],
    );
    expect(r.collectedManholes).toBe(1);
    expect(r.totalItems).toBe(1);
    expect(r.progress).toBe(1);
  });

  it('counts a completed multi-color stamp once', () => {
    const r = computeOverallProgress(
      [multiStamp],
      [
        makeCapture('stamp:mt-1:red', 'mt-1', 'red'),
        makeCapture('stamp:mt-1:blue', 'mt-1', 'blue'),
      ],
    );
    expect(r.completedStamps).toBe(1);
    expect(r.totalItems).toBe(1);
    expect(r.progress).toBe(1);
  });

  it('ignores retired items', () => {
    const retired = { ...manhole, id: 'mh-2', retired: true };
    const r = computeOverallProgress(
      [manhole, retired],
      [makeCapture('manhole:mh-1', 'mh-1'), makeCapture('manhole:mh-2', 'mh-2')],
    );
    expect(r.totalItems).toBe(1);
    expect(r.collectedManholes).toBe(1);
    expect(r.progress).toBe(1);
  });

  it('derives progress from DB queries, not hardcoded counters', () => {
    const r = computeOverallProgress(
      [manhole, singleStamp, multiStamp],
      [
        makeCapture('manhole:mh-1', 'mh-1'),
        makeCapture('stamp:st-1', 'st-1'),
        makeCapture('stamp:mt-1:red', 'mt-1', 'red'),
      ],
    );
    expect(r.collectedManholes).toBe(1);
    expect(r.completedStamps).toBe(1); // single stamp done, multi not done
    expect(r.totalItems).toBe(3);
    expect(r.progress).toBeCloseTo(2 / 3);
  });
});
