import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { X, Camera } from '@/components';
import { db } from '@/db/db';

import type { StampColor } from '@/domain/types';
import styles from './colorChooser.module.css';

const INK_ORDER: StampColor[] = ['red', 'yellow', 'green', 'blue', 'purple'];
const INK_LABELS_EN: Record<StampColor, string> = {
  red: 'Red',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
};
const INK_LABELS_FR: Record<StampColor, string> = {
  red: 'Rouge',
  yellow: 'Jaune',
  green: 'Vert',
  blue: 'Bleu',
  purple: 'Violet',
};
const INK_COLORS: Record<StampColor, string> = {
  red: '#E0607E',
  yellow: '#F2C14E',
  green: '#4FAE8A',
  blue: '#6FA8DC',
  purple: '#B9A6E8',
};

export function ColorChooserScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const lang = i18n.language as 'en' | 'fr';
  const inkLabels = lang === 'fr' ? INK_LABELS_FR : INK_LABELS_EN;

  const [selectedColor, setSelectedColor] = useState<StampColor | null>(null);

  const item = useLiveQuery(() => db.items.get(id ?? ''));
  const captures = useLiveQuery(() => db.captures.where('itemId').equals(id ?? '').toArray());

  const colors = useMemo(() => {
    if (!item) return INK_ORDER;
    const multiItem = item as { colors: StampColor[] };
    return multiItem.colors;
  }, [item]);

  const capturedColors = useMemo(() => {
    if (!item || !captures) return new Set<StampColor>();
    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    return new Set(
      itemCaptures.map((c) => c.color).filter((c): c is StampColor => c !== undefined),
    );
  }, [item, captures]);

  const remainingColors = colors.filter((c) => !capturedColors.has(c));
  const firstRemaining = remainingColors[0];

  const initialColor = selectedColor ?? firstRemaining ?? null;

  const handleOpenCamera = useCallback(() => {
    if (!initialColor) return;
    navigate(`/stamps/${id}/${initialColor}`);
  }, [navigate, id, initialColor]);

  if (!item) {
    return (
      <div className={styles.screen}>
        <h1 className="page-title">Loading…</h1>
      </div>
    );
  }

  const multiItem = item as {
    colors: StampColor[];
    names: { en?: string; ja?: string };
  };
  const name = multiItem.names.en ?? multiItem.names.ja ?? '';

  const isSelected = (c: StampColor) => initialColor === c;
  const isCollected = (c: StampColor) => capturedColors.has(c);

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={() => navigate(-1)}
          aria-label={t('common.back')}
        >
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className={styles.title}>{name}</h1>
      </header>

      <div className={styles.subtitle}>{t('scan.colorChooser')}</div>
      <p className={styles.subtitleText}>{t('scan.colorChooserSub')}</p>

      <div className={styles.colorOptions}>
        {colors.map((c) => {
          const sel = isSelected(c);
          const col = isCollected(c);
          return (
            <button
              key={c}
              className={sel ? `${styles.colorOption} ${styles.selected}` : styles.colorOption}
              onClick={() => setSelectedColor(c)}
              disabled={col}
              aria-pressed={sel}
            >
              <div
                className={styles.swatch}
                style={{ backgroundColor: INK_COLORS[c] }}
                aria-hidden="true"
              />
              {sel && (
                <div className={styles.swatchRing} aria-hidden="true" />
              )}
              <span className={styles.colorName}>{inkLabels[c]}</span>
              <span className={styles.state}>
                {col ? 'Collected' : 'Remaining'}
              </span>
            </button>
          );
        })}
      </div>

      <button
        className="btn-primary"
        onClick={handleOpenCamera}
        disabled={!initialColor}
        aria-label={`${t('scan.openCamera')} ${initialColor ? inkLabels[initialColor] : ''}`}
      >
        <Camera size={20} strokeWidth={2} aria-hidden="true" />
        {t('scan.openCamera')}
      </button>
    </div>
  );
}
