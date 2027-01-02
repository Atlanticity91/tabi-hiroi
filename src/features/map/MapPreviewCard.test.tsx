import { render, screen, waitFor } from '@testing-library/react';
import { MapPreviewCard } from './MapPreviewCard';
import { db } from '@/db/db';
import i18n from '@/app/i18n';
import type { Capture, Item } from '@/domain/types';

const base = {
  prefectureCode: '13',
  city: { en: 'Tokyo', ja: '東京都' },
  location: { lat: 35.68, lng: 139.76 },
  description: { en: 'Description' },
};

const manhole: Item = { ...base, id: 'm1', kind: 'manhole', names: { en: 'Shibuya Manhole' } };
const stamp: Item = { ...base, id: 's1', kind: 'stamp-single', names: { en: 'Senso-ji Stamp' }, ink: '#C9306A' };

function captureFor(itemId: string, key: string): Capture {
  const blob = new Blob(['photo'], { type: 'image/jpeg' });
  return {
    key,
    itemId,
    takenAt: '2026-05-12T10:00:00.000Z',
    fullBlob: blob,
    displayBlob: blob,
    thumbBlob: blob,
    width: 320,
    height: 320,
  };
}

describe('MapPreviewCard', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeAll(() => {
    // fake-indexeddb deserialises jsdom Blobs as plain objects; object URLs are
    // irrelevant to the status label under test.
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
  });

  afterAll(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  beforeEach(async () => {
    await i18n.changeLanguage('en');
    await db.delete();
    await db.open();
    await db.items.bulkPut([manhole, stamp]);
    await db.captures.bulkPut([
      captureFor('m1', 'manhole:m1'),
      captureFor('s1', 'stamp:s1'),
    ]);
  });

  afterEach(async () => {
    await db.delete();
  });

  it.each([
    { id: 'm1', kind: 'manhole' as const, name: 'Shibuya Manhole' },
    { id: 's1', kind: 'stamp' as const, name: 'Senso-ji Stamp' },
  ])('shows the collection date for a collected $kind', async ({ id, kind, name }) => {
    render(
      <MapPreviewCard
        feature={{
          id,
          kind,
          name,
          prefectureCode: '13',
          collected: true,
          captured: 1,
          total: 1,
        }}
        onClose={vi.fn()}
        onView={vi.fn()}
        onScan={vi.fn()}
      />,
    );

    const date = new Intl.DateTimeFormat('en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date('2026-05-12T10:00:00.000Z'));
    await waitFor(() => {
      expect(screen.getByText(`Collected on ${date}`)).toBeDefined();
    });
    expect(screen.queryByText('common.collectedOn')).toBeNull();
  });

  it('shows Not collected for an uncollected pin', async () => {
    render(
      <MapPreviewCard
        feature={{
          id: 'm1',
          kind: 'manhole',
          name: 'Shibuya Manhole',
          prefectureCode: '13',
          collected: false,
          captured: 0,
          total: 1,
        }}
        onClose={vi.fn()}
        onView={vi.fn()}
        onScan={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Not collected')).toBeDefined();
    });
  });
});
