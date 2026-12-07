import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin, Check } from '@/components';
import { db } from '@/db/db';
import { manholeCollected } from '@/domain/rules';
import { prefectureByCode } from '@/data/prefectures';
import styles from './manholeCollected.module.css';

export function ManholeCollectedScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const item = useLiveQuery(() => db.items.get(id ?? ''));
  const captures = useLiveQuery(() =>
    db.captures.where('itemId').equals(id ?? '').toArray(),
  );

  const collected = useMemo(() => {
    if (!item || !captures) return false;
    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    return manholeCollected(itemCaptures).collected;
  }, [item, captures]);

  const handleViewManhole = useCallback(
    () => {
      navigate(`/manholes/${id}`);
    },
    [navigate, id],
  );
  const handleContinue = useCallback(() => {
    navigate('/manholes');
  }, [navigate]);

  const prefecture = prefectureByCode(item?.prefectureCode ?? '');
  const cityName = item?.city.en ?? item?.city.ja ?? '';
  const name = item?.names.en ?? item?.names.ja ?? '';

  if (!item || !collected) {
    navigate(`/manholes/${id}`);
    return null;
  }

  return (
    <div className="screen screen--dark">
      <div className={styles.confetti} aria-hidden="true" />
      <div className={styles.completion}>
        <div className={styles.badge}>
          <Check size={32} strokeWidth={2} aria-hidden="true" />
        </div>
        <h1 className={styles.title}>{t('manholeCollected.title')}</h1>
        <p className={styles.subtitle}>{t('manholeCollected.subtitle')}</p>
        <div className={styles.artPanel} aria-hidden="true">
          ⬤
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
            {t('manholes.collectedCount', {
              collected: 1,
              total: 1,
            })}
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
          onClick={handleViewManhole}
          aria-label={t('manholeCollected.viewManhole')}
        >
          {t('manholeCollected.viewManhole')}
        </button>
        <button
          className="btn-text"
          onClick={handleContinue}
          aria-label={t('manholeCollected.continueCollecting')}
        >
          {t('manholeCollected.continueCollecting')}
        </button>
      </div>
    </div>
  );
}


