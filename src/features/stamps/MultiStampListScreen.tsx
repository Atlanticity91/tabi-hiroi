import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, SlidersHorizontal } from '@/components';
import { SearchField } from '@/components';
import { db } from '@/db/db';
import { multiStampProgress } from '@/domain/rules';
import { searchItems } from '@/domain/search';
import { prefectureByCode } from '@/data/prefectures';
import { Silhouette } from '@/components';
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

  const capturedMap = useMemo(() => {
    const map = new Map<string, { captured: number; total: number; completed: boolean }>();
    if (captures) {
      for (const item of results) {
        if (item.kind !== 'stamp-multi') continue;
        const itemCaptures = captures.filter((c) => c.itemId === item.id);
        const r = multiStampProgress(item.colors, itemCaptures);
        map.set(item.id, { captured: r.captured, total: r.total, completed: r.collected });
      }
    }
    return map;
  }, [captures, results]);

  const collectedCount = results.filter(
    (i) => capturedMap.get(i.id)?.completed ?? false,
  ).length;
  const totalCount = results.length;
  const progress = totalCount === 0 ? 0 : collectedCount / totalCount;

  const handleItemPress = useMemo(
    () => (id: string) => {
      navigate(`/stamps/multi/${id}`);
    },
    [navigate],
  );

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
          const stats = capturedMap.get(item.id);
          const captured = stats?.captured ?? 0;
          const completed = stats?.completed ?? false;
          const prefecture = prefectureByCode(item.prefectureCode);
          const cityName = item.city.en ?? item.city.ja ?? '';
          const dotColors = item.colors.map((c) => INK_COLORS[c]);

          return (
            <div
              key={item.id}
              className={`${styles.collectionCard}${completed ? ' ' + styles.collected : ''}`}
              onClick={() => handleItemPress(item.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleItemPress(item.id);
                }
              }}
            >
              <div className={styles.artPanel}>
                <Silhouette kind="stamp" className={styles.silhouette} />
                {completed && (
                  <span className="check-badge check-badge--corner" aria-hidden="true" />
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
                  <span className={styles.inkCount}>{captured} / {item.colors.length}</span>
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
