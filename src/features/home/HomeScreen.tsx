import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ManholeArt, StampArt } from '@/components';
import { db } from '@/db/db';
import { computeOverallProgress, singleStampCollected, multiStampProgress } from '@/domain/rules';
import type { Item } from '@/domain/types';
import styles from './home.module.css';

export function HomeScreen() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<1 | 2>(1);
  const gridRef = useRef<HTMLDivElement>(null);

  const items = useLiveQuery(() => db.items.toArray());
  const captures = useLiveQuery(() => db.captures.toArray());

  // Measure available height to decide 1 vs 2 rows (AGENTS.md 6.3 Home)
  useEffect(() => {
    const measure = () => {
      if (!gridRef.current) {
        setRows(1);
        return;
      }
      const screenTopInset = 56;
      const tabBarHeight = 84;
      const bottomPadding = 16;
      const categoryCardHeight = 220;
      const viewportH = window.innerHeight;
      const remaining =
        viewportH - screenTopInset - categoryCardHeight - tabBarHeight - bottomPadding;
      setRows(remaining >= 260 ? 2 : 1);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const cardCount = rows === 1 ? 3 : 6;

  const progress = useMemo(() => {
    if (!items || !captures) {
      return { collectedManholes: 0, totalManholes: 0, completedStamps: 0, totalStamps: 0, totalItems: 0, progress: 0 };
    }
    const overall = computeOverallProgress(items, captures);
    const manholeItems = items.filter((i): i is Extract<Item, { kind: 'manhole' }> => !i.retired && i.kind === 'manhole');
    const stampItems = items.filter(
      (i): i is Extract<Item, { kind: 'stamp-single' | 'stamp-multi' }> =>
        !i.retired && (i.kind === 'stamp-single' || i.kind === 'stamp-multi'),
    );
    let completedStamps = 0;
    for (const item of stampItems) {
      const itemCaptures = captures.filter((c) => c.itemId === item.id);
      if (
        (item.kind === 'stamp-single' && singleStampCollected(itemCaptures).collected) ||
        (item.kind === 'stamp-multi' && multiStampProgress(item.colors, itemCaptures).collected)
      ) {
        completedStamps += 1;
      }
    }
    return {
      collectedManholes: overall.collectedManholes,
      totalManholes: manholeItems.length,
      completedStamps,
      totalStamps: stampItems.length,
      totalItems: overall.totalItems,
      progress: overall.progress,
    };
  }, [items, captures]);

  // Recently collected items (sorted by takenAt desc), limited to cardCount
  const recentCollected = useMemo(() => {
    if (!items || !captures) return [];
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const sorted = [...captures].sort(
      (a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime(),
    );
    const seen = new Set<string>();
    const recent: { item: Item; thumbBlob: Blob }[] = [];
    for (const cap of sorted) {
      if (seen.has(cap.itemId)) continue;
      seen.add(cap.itemId);
      const item = itemMap.get(cap.itemId);
      if (item && !item.retired) {
        recent.push({ item, thumbBlob: cap.thumbBlob });
        if (recent.length >= cardCount) break;
      }
    }
    return recent;
  }, [items, captures, cardCount]);

  // Create object URLs for recent thumbnails (memoized + cleanup)
  const [recentThumbUrls, setRecentThumbUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const urls = new Map<string, string>();
    for (const { item, thumbBlob } of recentCollected) {
      if (thumbBlob) {
        urls.set(item.id, URL.createObjectURL(thumbBlob));
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URL creation is a side effect, see useObjectUrl hook
    setRecentThumbUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [recentCollected]);

  return (
    <div className="screen">
      <header className={styles.homeHeader}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className={styles.homeIcon} />
        <div>
          <h1 className={styles.title}>{t('home.title')}</h1>
          <p className={styles.tagline}>{t('tagline')}</p>
        </div>
      </header>

      <section className={styles.progressSection}>
        <h2 className={styles.sectionTitle}>{t('home.overallProgress')}</h2>
        <div
          className="card"
          style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 20 }}
        >
          <div className={styles.ringCard}>
            <svg width="110" height="110" className={styles.ringSvg}>
              <circle cx="55" cy="55" r="50" className={styles.ringTrack} />
              <circle
                cx="55"
                cy="55"
                r="50"
                className={styles.ringFill}
                style={{
                  strokeDasharray: 314,
                  strokeDashoffset: 314 * (1 - progress.progress),
                }}
              />
            </svg>
            <span className={styles.ringPercent}>
              {Math.round(progress.progress * 100)}%
            </span>
          </div>
          <div className={styles.counts}>
            <div className={styles.count}>
              <span className={styles.countLabel}>{t('home.manholeCovers')}</span>
              <span className={styles.countValue}>
                {progress.collectedManholes} / {progress.totalManholes}
              </span>
            </div>
            <div className={styles.count}>
              <span className={styles.countLabel}>{t('home.stamps')}</span>
              <span className={styles.countValue}>
                {progress.completedStamps} / {progress.totalStamps}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.categoriesSection}>
        <div className={styles.categoryCards}>
          <NavLink
            to="/manholes"
            className={({ isActive }) =>
              isActive ? `${styles.categoryCard} ${styles.categoryCardActive}` : styles.categoryCard
            }
          >
            <div className={styles.artPanel}>
              <ManholeArt size={78} />
            </div>
            <div className={styles.categoryBody}>
              <h2 className={styles.categoryName}>{t('home.manholeCovers')}</h2>
              <span className={styles.explore}>{t('home.explore')}&nbsp;&rarr;</span>
            </div>
          </NavLink>
          <NavLink
            to="/stamps"
            className={({ isActive }) =>
              isActive ? `${styles.categoryCard} ${styles.categoryCardActive}` : styles.categoryCard
            }
          >
            <div className={styles.artPanel}>
              <StampArt kind="multi" size={78} />
            </div>
            <div className={styles.categoryBody}>
              <h2 className={styles.categoryName}>{t('home.stamps')}</h2>
              <span className={styles.explore}>{t('home.explore')}&nbsp;&rarr;</span>
            </div>
          </NavLink>
        </div>
      </section>

      <section className={styles.recentSection}>
        <div className={styles.recentHeader}>
          <h2 className={styles.recentTitle}>{t('home.recentlyCollected')}</h2>
          <NavLink to="/manholes" className={styles.viewAll}>
            {t('home.viewAll')}
          </NavLink>
        </div>
        <div ref={gridRef} className={styles.recentGrid}>
          {recentCollected.map(({ item }) => {
            const thumbUrl = recentThumbUrls.get(item.id);
            return (
              <div
                key={item.id}
                className={styles.recentCell}
                onClick={() => {
                  if (item.kind === 'manhole') {
                    window.location.hash = `#/manholes/${item.id}`;
                  } else if (item.kind === 'stamp-multi') {
                    window.location.hash = `#/stamps/multi/${item.id}`;
                  } else {
                    window.location.hash = `#/stamps/single/${item.id}`;
                  }
                }}
                role="button"
                tabIndex={0}
                data-testid="recent-cell"
              >
                {thumbUrl ? (
                  <img src={thumbUrl} alt="" className={styles.recentThumb} />
                ) : (
                  <div className={styles.recentPlaceholder}>—</div>
                )}
              </div>
            );
          })}
          {/* Fill remaining cells with empty placeholders */}
          {Array.from({ length: cardCount - recentCollected.length }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className={styles.recentCell}
              data-testid="recent-cell"
            >
              <div className={styles.recentPlaceholder}>—</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default HomeScreen;
