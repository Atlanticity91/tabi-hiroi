/**
 * MapPreviewCard (AGENTS.md section 7.3).
 *
 * Bottom preview card shown when tapping a map point or cluster.
 * Design follows agent/overlay/map-pin-card.md and map-pin-card-design.md.
 */

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, MapPin, ManholeArt, StampArt, X, useObjectUrl } from '@/components';
import { db } from '@/db/db';
import { prefectureByCode } from '@/data/prefectures';
import type { Capture, Item } from '@/domain/types';
import styles from './mapPreviewCard.module.css';

const THEMES = {
  manhole: { glyph: '蓋' },
  stamp: { glyph: '印' },
} as const;

interface MapPreviewCardProps {
  feature: {
    id: string;
    kind: 'manhole' | 'stamp';
    name: string;
    prefectureCode: string;
    collected: boolean;
    captured: number;
    total: number;
    colors?: string[];
  };
  onClose: () => void;
  onView: (id: string, kind: 'manhole' | 'stamp') => void;
  onScan: (id: string, kind: 'manhole' | 'stamp', color?: string) => void;
}

function formatDate(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function MapPreviewCard({
  feature,
  onClose,
  onView,
  onScan,
}: MapPreviewCardProps) {
  const { t, i18n } = useTranslation();
  const [item, setItem] = useState<Item | null>(null);
  const [latestCapture, setLatestCapture] = useState<Capture | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadItem = async () => {
      const dbItem = await db.items.get(feature.id);
      if (!cancelled) setItem((dbItem as Item) ?? null);
    };
    void loadItem();
    return () => {
      cancelled = true;
    };
  }, [feature.id]);

  useEffect(() => {
    let cancelled = false;
    const loadCapture = async () => {
      const captures = await db.captures.where('itemId').equals(feature.id).toArray();
      if (cancelled) return;
      if (captures.length === 0) {
        setLatestCapture(null);
        return;
      }
      captures.sort((a, b) => a.takenAt.localeCompare(b.takenAt));
      setLatestCapture(captures[captures.length - 1] ?? null);
    };
    void loadCapture();
    return () => {
      cancelled = true;
    };
  }, [feature.id, feature.collected, feature.captured]);

  const thumbUrl = useObjectUrl(latestCapture?.thumbBlob);

  const prefecture = prefectureByCode(feature.prefectureCode);
  const prefectureName = prefecture?.names.en ?? prefecture?.names.ja ?? feature.prefectureCode;
  const cityName = item?.city.en ?? item?.city.ja ?? '';
  const place = [prefectureName, cityName].filter(Boolean).join(' · ');

  const title = item?.names.en ?? item?.names.ja ?? feature.name;
  const japaneseName = item?.names.ja && item.names.ja !== title ? item.names.ja : null;

  const collectedDate = latestCapture?.takenAt ? formatDate(latestCapture.takenAt, i18n.language) : '';
  const statusText = feature.collected
    ? collectedDate
      ? t('common.collectedOn', { date: collectedDate })
      : t('common.collected')
    : t('common.not_collected');

  const coords = item?.location;
  const directionsHref = coords
    ? `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`
    : null;

  const theme = THEMES[feature.kind];
  const scanLabel = feature.collected ? t('common.retake') : t('common.scan');
  const showProgress = feature.total > 1;

  return (
    <div
      className={`${styles.mapPreview} ${styles[feature.kind]}`}
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label={title}
    >
      <div className={styles.grip} aria-hidden="true" />
      <button
        type="button"
        className={styles.close}
        onClick={onClose}
        aria-label={t('common.close')}
      >
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div className={styles.head}>
        <div className={styles.thumbWrap}>
          {thumbUrl ? (
            <img src={thumbUrl} alt="" className={styles.thumb} />
          ) : feature.kind === 'manhole' ? (
            <div className={styles.silhouette} aria-hidden="true">
              <ManholeArt size={88} className={styles.art} />
            </div>
          ) : (
            <div className={styles.silhouette} aria-hidden="true">
              <StampArt kind="single" size={88} className={styles.art} />
            </div>
          )}
          <span className={styles.badge} aria-hidden="true">
            {theme.glyph}
          </span>
        </div>

        <div className={styles.body}>
          <div className={styles.name}>{title}</div>
          {japaneseName && (
            <div className={styles.nameJa} lang="ja">
              {japaneseName}
            </div>
          )}
          <div className={styles.location}>
            <MapPin size={14} strokeWidth={2} aria-hidden="true" />
            <span>{place}</span>
          </div>
          <div className={styles.status}>{statusText}</div>
          {showProgress && (
            <div className={styles.progress}>
              {feature.captured} / {feature.total}
            </div>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        {directionsHref ? (
          <a
            href={directionsHref}
            target="_blank"
            rel="noreferrer noopener"
            className={styles.action}
          >
            {t('common.directions')}
          </a>
        ) : (
          <span className={`${styles.action} ${styles.disabled}`} aria-disabled="true">
            {t('common.directions')}
          </span>
        )}
        <button
          type="button"
          className={styles.action}
          onClick={() => onView(feature.id, feature.kind)}
        >
          {t('common.view')}
        </button>
        <button
          type="button"
          className={`${styles.action} ${styles.primary}`}
          onClick={() => onScan(feature.id, feature.kind, feature.colors?.[0])}
        >
          <Camera size={16} strokeWidth={2} aria-hidden="true" />
          {scanLabel}
        </button>
      </div>
    </div>
  );
}

export default MapPreviewCard;
