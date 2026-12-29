import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, SlidersHorizontal, Check } from '@/components';
import { SearchField } from '@/components';
import { db } from '@/db/db';
import { multiStampProgress } from '@/domain/rules';
import { searchItems } from '@/domain/search';
import { prefectureByCode } from '@/data/prefectures';
import { StampArt } from '@/components';
import { FilterSheet } from '@/features/filter/FilterSheet';
import type { StampColor } from '@/domain/types';
import styles from './multiStampList.module.css';

const INK_COLORS: Record<StampColor, string> = {
  red: '#E0607E',
  yellow: '#F2C14E',
  green: '#4FAE8A',
  blue: '#6FA8DC',
  purple: '#B9A6E8',
};

type StatusFilter = 'all' | 'in_progress' | 'completed' | 'not_started';

export function MultiStampListScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<{
    status: StatusFilter;
    prefectureCode: string | null;
  }>({ status: 'all', prefectureCode: null });

  const items = useLiveQuery(() =>
    db.items.where('kind').equals('stamp-multi').toArray(),
  );
  const captures = useLiveQuery(() => db.captures.toArray());

  // Debounce search 150ms (AGENTS.md 8.2)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const results = useMemo(() => {
    if (!items || !captures) return [];
    let filtered = items.filter((i) => !i.retired);

    // Prefecture filter
    if (filters.prefectureCode) {
      filtered = filtered.filter((i) => i.prefectureCode === filters.prefectureCode);
    }

    // Status filter
    if (filters.status !== 'all') {
      filtered = filtered.filter((i) => {
        if (i.kind !== 'stamp-multi') return false;
        const itemCaptures = captures.filter((c) => c.itemId === i.id);
        const r = multiStampProgress(i.colors, itemCaptures);
        if (filters.status === 'completed') return r.collected;
        if (filters.status === 'not_started') return !r.collected;
        return r.status === 'in_progress';
      });
    }

    // Search (AGENTS.md 8.2)
    if (debouncedQuery) {
      const prefNames: Record<string, string> = {};
      filtered = searchItems(filtered, debouncedQuery, prefNames);
    }

    return filtered;
  }, [items, captures, filters, debouncedQuery]);

  // Build per-item captured state + thumb blob (gallery-size, 320px)
  const itemData = useMemo(() => {
    const map = new Map<string, { completed: boolean; captured: number; total: number; thumbBlob?: Blob }>();
    if (captures) {
      for (const item of results) {
        if (item.kind !== 'stamp-multi') continue;
        const itemCaptures = captures.filter((c) => c.itemId === item.id);
        const r = multiStampProgress(item.colors, itemCaptures);
        const lastCapture = itemCaptures[itemCaptures.length - 1];
        map.set(item.id, {
          completed: r.collected,
          captured: r.captured,
          total: r.total,
          ...(r.collected && lastCapture ? { thumbBlob: lastCapture.thumbBlob } : {}),
        });
      }
    }
    return map;
  }, [captures, results]);

  // Create object URLs for collected items with thumb blobs (memoized + cleanup)
  const [thumbUrls, setThumbUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const urls = new Map<string, string>();
    for (const [itemId, data] of itemData) {
      if (data.completed && data.thumbBlob) {
        urls.set(itemId, URL.createObjectURL(data.thumbBlob));
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URL creation is a side effect, see useObjectUrl hook
    setThumbUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [itemData]);

  const collectedCount = results.filter(
    (i) => itemData.get(i.id)?.completed ?? false,
  ).length;
  const totalCount = results.length;
  const progress = totalCount === 0 ? 0 : collectedCount / totalCount;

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
          className="icon-btn"
          onClick={() => setFilterOpen(true)}
          aria-label={t('stamps.filter')}
        >
          <SlidersHorizontal size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.searchRow}>
        <SearchField
          placeholder={t('stamps.searchPlaceholder')}
          value={searchQuery}
          onChange={setSearchQuery}
        />
      </div>

      <div className={styles.countContainer}>
        <span className={styles.countLabel}>
          {t('stamps.collectedCount', { collected: collectedCount, total: totalCount })}
        </span>
      </div>

      <div className={styles.progressContainer}>
        <div className="progress">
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

      <div className={styles.grid}>
        {results.map((item) => {
          if (item.kind !== 'stamp-multi') return null;
          const data = itemData.get(item.id);
          const completed = data?.completed ?? false;
          const prefecture = prefectureByCode(item.prefectureCode);
          const cityName = item.city.en ?? item.city.ja ?? '';
          const dotColors = item.colors.map((c) => INK_COLORS[c]);
          const thumbUrl = completed ? thumbUrls.get(item.id) : undefined;

          return (
            <div
              key={item.id}
              className={styles.collectionCard}
              onClick={() => navigate(`/stamps/multi/${item.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(`/stamps/multi/${item.id}`);
                }
              }}
            >
              <div className={styles.artPanel}>
                {thumbUrl ? (
                  <img src={thumbUrl} alt="" className={styles.collectionThumb} />
                ) : (
                  <StampArt kind="multi" size={96} />
                )}
                {completed && (
                  <button
                    className="check-badge check-badge--corner"
                    aria-label={t('stampProgress.completed')}
                  >
                    <Check size={20} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className={styles.body}>
                <div className={styles.name}>{item.names.en ?? item.names.ja ?? ''}</div>
                <div className={styles.city}>
                  {prefecture ? prefecture.names.en : ''} · {cityName}
                </div>
                <div className={styles.inkDots}>
                  {dotColors.map((c) => (
                    <span key={c} className="dot" style={{ '--c': c } as React.CSSProperties} />
                  ))}
                  <span className={styles.inkCount}>
                    {data?.captured ?? 0} / {data?.total ?? item.colors.length}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <FilterSheet
        isOpen={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={setFilters}
        resultCount={totalCount}
      />
    </div>
  );
}

export default MultiStampListScreen;
