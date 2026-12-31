/**
 * MapPreviewCard (AGENTS.md section 7.3).
 *
 * Bottom preview card shown when tapping a map point or cluster.
 * Displays name, prefecture/city, status badge ("Collected on <date>" or
 * "Not collected"), "View" link and "Scan" button.
 * Design follows the photo overlay spec from AGENTS.md section 4.3.
 */

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, MapPin, X } from '@/components';
import { PhotoPlaceholder } from '@/components';
import { useObjectUrl } from '@/components';
import { db } from '@/db/db';
import { prefectureByCode } from '@/data/prefectures';
import type { Item } from '@/domain/types';
import styles from './mapPreviewCard.module.css';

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

export function MapPreviewCard({
  feature,
  onClose,
  onView,
  onScan,
}: MapPreviewCardProps) {
  const { t } = useTranslation();

  const [thumbBlob, setThumbBlob] = useState<Blob | null>(null);
  const [item, setItem] = useState<Item | null>(null);

  // Load item data for city name and full name (AGENTS.md 7.3)
  useEffect(() => {
    const loadItem = async () => {
      const dbItem = await db.items.get(feature.id);
      if (dbItem) setItem(dbItem as Item);
    };
    loadItem();
  }, [feature.id]);

  // Load thumb blob for collected items (AGENTS.md 4.4: thumbs use thumbBlob)
  useEffect(() => {
    const loadThumb = async () => {
      if (!item) return;
      const itemCaptures = await db.captures.where('itemId').equals(item.id).toArray();
      if (itemCaptures.length > 0) {
        setThumbBlob(itemCaptures[itemCaptures.length - 1].thumbBlob);
      }
    };
    loadThumb();
  }, [item]);

  const thumbUrl = useObjectUrl(thumbBlob ?? undefined);

  const prefecture = prefectureByCode(feature.prefectureCode);
  const cityName = item?.city.en ?? item?.city.ja ?? '';
  const name = item?.names.en ?? item?.names.ja ?? feature.name;

  const statusText = feature.collected
    ? t('common.collected')
    : t('common.not_collected');
  const statusVariant = feature.collected ? 'collected' : 'not_collected';

  const handleView = () => {
    onView(feature.id, feature.kind);
  };

  const handleScan = () => {
    onScan(feature.id, feature.kind, feature.colors?.[0]);
  };

  return (
    <div className={styles.mapPreview} onClick={(e) => e.stopPropagation()}>
      <button
        className="icon-btn icon-btn--ghost"
        onClick={onClose}
        aria-label={t('common.close')}
      >
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div className={styles.mapPreviewContent}>
        <div className={styles.thumbWrap}>
          {feature.collected && thumbUrl ? (
            <img src={thumbUrl} alt="" className={styles.thumb} />
          ) : (
            <PhotoPlaceholder className={styles.silhouette} />
          )}
          {feature.collected && (
            <span className={styles.collectedBadge} aria-hidden="true" />
          )}
        </div>

        <div className={styles.body}>
          <div className={styles.name}>{name}</div>
          <div className={styles.location}>
            <MapPin size={12} strokeWidth={2} aria-hidden="true" />
            <span>
              {prefecture ? prefecture.names.en : ''} · {cityName}
            </span>
          </div>
          {feature.collected && (
            <div className={styles.collectedOn}>
              {t('common.collectedOn', { date: '...' })}
            </div>
          )}
          {!feature.collected && (
            <span className={`status-pill ${statusVariant}`}>{statusText}</span>
          )}
        </div>

        <div className={styles.actions}>
          <div className={styles.actionGroup}>
            <button
              className="btn-text"
              onClick={handleView}
              aria-label={t('common.view')}
            >
              {t('common.view')}
            </button>
          </div>
          <div className={styles.actionGroup}>
            <button
              className="btn-secondary"
              onClick={handleScan}
              aria-label={t('common.scan')}
            >
              <Camera size={16} strokeWidth={2} aria-hidden="true" />
              {t('common.scan')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MapPreviewCard;
