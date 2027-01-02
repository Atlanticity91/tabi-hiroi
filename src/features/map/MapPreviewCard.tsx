/**
 * MapPreviewCard (AGENTS.md section 7.3).
 *
 * Bottom preview card shown when tapping a map point or cluster.
 * Displays name, prefecture/city, status badge ("Collected on <date>" or
 * "Not collected"), "View" link and "Scan" button.
 * Design follows AGENTS.md section 4.3 photo overlay spec.
 */

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, MapPin, X } from '@/components';
import { db } from '@/db/db';
import { prefectureByCode } from '@/data/prefectures';
import type { Item } from '@/domain/types';
import styles from './mapPreviewCard.module.css';

const THEMES: Record<'manhole' | 'stamp', { bg: string; text: string; sub: string; glyph: string }> = {
  manhole: {
    bg: '#2f2640',
    text: '#ffffff',
    sub: '#cbb8ea',
    glyph: '蓋',
  },
  stamp: {
    bg: '#f4effa',
    text: '#3d2f5c',
    sub: '#6b5594',
    glyph: '印',
  },
};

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

  const [item, setItem] = useState<Item | null>(null);

  // Load item data for city name and full name (AGENTS.md 7.3)
  useEffect(() => {
    const loadItem = async () => {
      const dbItem = await db.items.get(feature.id);
      if (dbItem) setItem(dbItem as Item);
    };
    loadItem();
  }, [feature.id]);

  const prefecture = prefectureByCode(feature.prefectureCode);
  const cityName = item?.city.en ?? item?.city.ja ?? '';
  const name = item?.names.en ?? item?.names.ja ?? feature.name;

  const theme = THEMES[feature.kind];

  const handleView = () => {
    onView(feature.id, feature.kind);
  };

  const handleScan = () => {
    onScan(feature.id, feature.kind, feature.colors?.[0]);
  };

  return (
    <div className={`${styles.mapPreview} ${styles[feature.kind]}`} onClick={(e) => e.stopPropagation()}>
      <button className="icon-btn icon-btn--ghost" onClick={onClose} aria-label={t('common.close')}>
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <div className={styles.mapPreview}>
        <div className={styles.pinBadge}>{theme.glyph}</div>

        <div className={styles.body}>
          <div className={styles.name}>{name}</div>
          {item?.names.ja && item.names.ja !== feature.name && (
            <div className={styles.nameJa}>{item.names.ja}</div>
          )}
          <div className={styles.location}>
            <MapPin size={12} strokeWidth={2} aria-hidden="true" />
            <span>
              {prefecture ? prefecture.names.en : ''} · {cityName}
            </span>
          </div>
          <div className={styles.status}>
            {feature.collected ? t('common.collectedOn', { date: '' }) : t('common.not_collected')}
          </div>
        </div>

        <div className={styles.actions}>
          <div className={styles.actionGroup}>
            <button className="btn-text" onClick={handleView} aria-label={t('common.view')}>
              {t('common.view')}
            </button>
          </div>
          <div className={styles.actionGroup}>
            <button className="btn-secondary" onClick={handleScan} aria-label={t('common.scan')}>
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
