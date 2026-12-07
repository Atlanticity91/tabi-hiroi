import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin, Check } from '@/components';
import { db } from '@/db/db';
import { multiStampProgress } from '@/domain/rules';
import { prefectureByCode } from '@/data/prefectures';
import { StampArt } from '@/components';
import type { Item } from '@/domain/types';
import styles from './stampCompleted.module.css';

export function StampCompletedScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const item = useLiveQuery(() => db.items.get(id ?? ''));
  const captures = useLiveQuery(() =>
    db.captures.where('itemId').equals(id ?? '').toArray(),
  );

  const stats = useMemo(() => {
    if (!item || !captures) return { completed: false, captured: 0, total: 0 };
    const multiItem = item as Extract<Item, { kind: 'stamp-multi' }>;
    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    const r = multiStampProgress(multiItem.colors, itemCaptures);
    return { completed: r.collected, captured: r.captured, total: r.total };
  }, [item, captures]);

  const multiItem = item as Extract<Item, { kind: 'stamp-multi' }> | undefined;
  const prefecture = prefectureByCode(multiItem?.prefectureCode ?? '');
  const cityName = multiItem?.city.en ?? multiItem?.city.ja ?? '';
  const name = multiItem?.names.en ?? multiItem?.names.ja ?? '';

  if (!multiItem || !stats.completed) {
    navigate(`/stamps/multi/${id}`);
    return null;
  }

  const handleViewStamp = () => {
    navigate(`/stamps/multi/${id}`);
  };
  const handleContinue = () => {
    navigate('/stamps');
  };

  return (
    <div className="screen screen--dark">
      <div className={styles.confetti} aria-hidden="true" />
      <div className={styles.completion}>
        <div className={styles.badge}>
          <Check size={32} strokeWidth={2} aria-hidden="true" />
        </div>
        <h1 className={styles.title}>{t('stampCompleted.title')}</h1>
        <p className={styles.subtitle}>{t('stampCompleted.subtitle')}</p>
        <div className={styles.artPanel} aria-hidden="true">
          <StampArt kind="multi" size={190} />
        </div>
        <div className={styles.name}>{name}</div>
        <div className={styles.location}>
          <MapPin size={16} strokeWidth={2} aria-hidden="true" />
          <span>
            {prefecture ? prefecture.names.en : ''} · {cityName}
          </span>
        </div>
        <div className={styles.countRow}>
          <span className={styles.countLabel}>
            {t('stamps.collectedCount', { collected: 1, total: 1 })}
          </span>
        </div>
        <div className={styles.progressContainer}>
          <div className="progress progress--pink progress--thick">
            <div
              className="progress__fill"
              style={{ width: '100%' }}
              role="progressbar"
              aria-valuenow={100}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
        <button
          className="btn-primary"
          onClick={handleViewStamp}
          aria-label={t('stampCompleted.viewStamp')}
        >
          {t('stampCompleted.viewStamp')}
        </button>
        <button
          className="btn-text"
          onClick={handleContinue}
          aria-label={t('stampCompleted.continueCollecting')}
        >
          {t('stampCompleted.continueCollecting')}
        </button>
      </div>
    </div>
  );
}
