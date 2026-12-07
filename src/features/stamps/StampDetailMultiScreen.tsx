import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Share2, Camera, ChevronRight } from '@/components';
import { db } from '@/db/db';
import { multiStampProgress } from '@/domain/rules';
import { prefectureByCode } from '@/data/prefectures';
import { StampArt } from '@/components';
import { useObjectUrl } from '@/components';
import type { Item, StampColor } from '@/domain/types';
import styles from './stampProgress.module.css';

const INK_ORDER: StampColor[] = ['red', 'yellow', 'green', 'blue', 'purple'];
const INK_COLORS: Record<StampColor, string> = {
  red: '#E0607E',
  yellow: '#F2C14E',
  green: '#4FAE8A',
  blue: '#6FA8DC',
  purple: '#B9A6E8',
};
const INK_LABELS_FR: Record<StampColor, string> = {
  red: 'Rouge',
  yellow: 'Jaune',
  green: 'Vert',
  blue: 'Bleu',
  purple: 'Violet',
};
const INK_LABELS_EN: Record<StampColor, string> = {
  red: 'Red',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
};

export function StampDetailMultiScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const lang = i18n.language as 'en' | 'fr';
  const inkLabels = lang === 'fr' ? INK_LABELS_FR : INK_LABELS_EN;

  const item = useLiveQuery(() => db.items.get(id ?? ''));
  const captures = useLiveQuery(() =>
    db.captures.where('itemId').equals(id ?? '').toArray(),
  );

  const multiItem = item as Extract<Item, { kind: 'stamp-multi' }> | undefined;

  const stats = useMemo(() => {
    if (!multiItem || !captures)
      return { captured: 0, total: 0, completed: false, capturedColors: new Set<StampColor>() };
    const itemCaptures = captures.filter((c) => c.itemId === multiItem.id);
    const r = multiStampProgress(multiItem.colors, itemCaptures);
    const capturedColors = new Set(
      itemCaptures.map((c) => c.color).filter((c): c is StampColor => c !== undefined),
    );
    return { ...r, capturedColors };
  }, [multiItem, captures]);

  const getBlobForColor = (color: StampColor): Blob | undefined => {
    if (!captures || !multiItem) return undefined;
    const cap = captures.find((c) => c.itemId === multiItem.id && c.color === color);
    return cap?.thumbBlob;
  };

  // Pre-compute object URLs for all captured color thumbnails (hook rule: no hooks in .map() or loops)
  // These are called unconditionally before any early return.
  const colorThumbUrls: Record<StampColor, string | undefined> = {
    red: useObjectUrl(getBlobForColor('red')),
    yellow: useObjectUrl(getBlobForColor('yellow')),
    green: useObjectUrl(getBlobForColor('green')),
    blue: useObjectUrl(getBlobForColor('blue')),
    purple: useObjectUrl(getBlobForColor('purple')),
  };

  const prefecture = prefectureByCode(multiItem?.prefectureCode ?? '');
  const cityName = multiItem?.city.en ?? multiItem?.city.ja ?? '';
  const name = multiItem?.names.en ?? multiItem?.names.ja ?? '';

  if (!multiItem) {
    return (
      <div className="screen">
        <h1 className="page-title">Loading…</h1>
      </div>
    );
  }

  const allCaptured = stats.completed;

  const handleScanColor = (color: StampColor) => {
    navigate(`/stamps/${multiItem.id}/${color}`);
  };

  const handleViewFullStamp = () => {
    navigate(`/stamps/single/${multiItem.id}`);
  };

  return (
    <div className="screen">
      <header className={styles.header}>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={() => navigate(-1)}
          aria-label={t('common.back')}
        >
          <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className={styles.title}>{t('stampList.multi')}</h1>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={() => {}}
          aria-label={t('common.share')}
        >
          <Share2 size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.hero}>
        <StampArt kind="multi" size={140} />
      </div>

      <div className={styles.detailSheet}>
        <div className={styles.locationRow}>
          <span className={styles.locationText}>
            {prefecture ? prefecture.names.en : ''} · {cityName}
          </span>
        </div>

        <h1 className={styles.itemTitle}>{name}</h1>

        <span className={styles.statusPill}>
          {allCaptured ? t('stampProgress.completed') : t('stampProgress.inProgress')}
        </span>

        <div className={styles.colorBar}>
          {INK_ORDER.map((color) => {
            const captured = stats.capturedColors.has(color);
            return (
              <div
                key={color}
                className={styles.colorSegment}
                style={{
                  background: captured ? INK_COLORS[color] : '#E7DFE3',
                }}
              />
            );
          })}
          <span className={styles.colorCount}>
            {stats.captured} / {stats.total}
          </span>
        </div>

        <div className={styles.colorRows}>
          {multiItem.colors.map((color: StampColor) => {
            const captured = stats.capturedColors.has(color);
            const itemCapture = captures?.find(
              (c) => c.itemId === multiItem.id && c.color === color,
            );
            const thumbUrl = colorThumbUrls[color];
            const takenAt = itemCapture
              ? new Date(itemCapture.takenAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })
              : '';
            return (
              <div key={color} className={styles.colorRow}>
                <div
                  className={styles.colorDot}
                  style={{ backgroundColor: INK_COLORS[color] }}
                  aria-hidden="true"
                />
                <div className={styles.colorThumb}>
                  {thumbUrl ? (
                    <img src={thumbUrl} alt="" className={styles.colorThumbImg} />
                  ) : (
                    <div className={styles.emptyTile} />
                  )}
                </div>
                <div className={styles.colorBody}>
                  <div className={styles.colorName}>{inkLabels[color]}</div>
                  <div className={styles.colorStatus}>
                    {captured
                      ? t('stampProgress.completedOn', { date: takenAt })
                      : t('stampProgress.notCaptured')}
                  </div>
                </div>
                {captured ? (
                  <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <button
                    className={styles.scanChip}
                    onClick={() => handleScanColor(color)}
                    aria-label={`${t('stampProgress.scanColor')} ${inkLabels[color]}`}
                  >
                    <Camera size={16} strokeWidth={2} aria-hidden="true" />
                    {t('stampProgress.scanColor')}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <button
          className="btn-primary"
          onClick={handleViewFullStamp}
          aria-label={t('stampProgress.viewFullStamp')}
        >
          {t('stampProgress.viewFullStamp')}
        </button>
      </div>
    </div>
  );
}
