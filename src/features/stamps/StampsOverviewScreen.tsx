import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from '@/components';
import { db } from '@/db/db';
import { singleStampCollected, multiStampProgress } from '@/domain/rules';
import { StampArt } from '@/components';
import type { Item } from '@/domain/types';
import styles from './stampsOverview.module.css';

export function StampsOverviewScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const items = useLiveQuery(() => db.items.toArray());
  const captures = useLiveQuery(() => db.captures.toArray());

  const summary = useMemo(() => {
    if (!items || !captures) {
      return { multi: { collected: 0, total: 0 }, single: { collected: 0, total: 0 } };
    }
    const multiItems = items.filter(
      (i): i is Extract<Item, { kind: 'stamp-multi' }> =>
        !i.retired && i.kind === 'stamp-multi',
    );
    const singleItems = items.filter(
      (i): i is Extract<Item, { kind: 'stamp-single' }> =>
        !i.retired && i.kind === 'stamp-single',
    );

    let multiCollected = 0;
    for (const item of multiItems) {
      const itemCaptures = captures.filter((c) => c.itemId === item.id);
      if (multiStampProgress(item.colors, itemCaptures).collected) multiCollected += 1;
    }

    let singleCollected = 0;
    for (const item of singleItems) {
      const itemCaptures = captures.filter((c) => c.itemId === item.id);
      if (singleStampCollected(itemCaptures).collected) singleCollected += 1;
    }

    return {
      multi: { collected: multiCollected, total: multiItems.length },
      single: { collected: singleCollected, total: singleItems.length },
    };
  }, [items, captures]);

  const totalCollected = summary.multi.collected + summary.single.collected;
  const totalItems = summary.multi.total + summary.single.total;
  const progress = totalItems === 0 ? 0 : totalCollected / totalItems;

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
        <h1 className={styles.title}>{t('stamps.title')}</h1>
        <div className={styles.headerSpacer} />
      </header>

      <div className={styles.countContainer}>
        <span className={styles.countLabel}>
          {t('stamps.collectedCount', { collected: totalCollected, total: totalItems })}
        </span>
      </div>

      <div className={styles.progressContainer}>
        <div className="progress progress--pink">
          <div
            className="progress__fill"
            style={{ width: `${Math.round(progress * 100)}%` }}
            role="progressbar"
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      </div>

      <div className={styles.categoryCards}>
        <a
          href="/stamps/multi"
          className={styles.categoryCard}
          onClick={(e) => {
            e.preventDefault();
            navigate('/stamps/multi');
          }}
        >
          <div className={styles.artPanel}>
            <StampArt kind="multi" size={78} />
          </div>
          <div className={styles.categoryBody}>
            <h2 className={styles.categoryName}>{t('stampOverview.multi')}</h2>
            <span className={styles.explore}>{t('stampOverview.chevron')}&nbsp;&rarr;</span>
          </div>
          <div className={styles.countBadge}>
            <span className={styles.countValue}>
              {t('stampOverview.multiCount', {
                collected: summary.multi.collected,
                total: summary.multi.total,
              })}
            </span>
          </div>
        </a>
        <a
          href="/stamps/single"
          className={styles.categoryCard}
          onClick={(e) => {
            e.preventDefault();
            navigate('/stamps/single');
          }}
        >
          <div className={styles.artPanel}>
            <StampArt kind="single" size={78} />
          </div>
          <div className={styles.categoryBody}>
            <h2 className={styles.categoryName}>{t('stampOverview.single')}</h2>
            <span className={styles.explore}>{t('stampOverview.chevron')}&nbsp;&rarr;</span>
          </div>
          <div className={styles.countBadge}>
            <span className={styles.countValue}>
              {t('stampOverview.singleCount', {
                collected: summary.single.collected,
                total: summary.single.total,
              })}
            </span>
          </div>
        </a>
      </div>
    </div>
  );
}
