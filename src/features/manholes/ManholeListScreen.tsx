import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, SlidersHorizontal } from '@/components';
import { SearchField } from '@/components';
import { db } from '@/db/db';
import { manholeCollected } from '@/domain/rules';
import { searchItems } from '@/domain/search';
import { prefectureByCode } from '@/data/prefectures';
import { Silhouette } from '@/components';
import { FilterSheet } from '@/features/filter/FilterSheet';
import styles from './manholeList.module.css';

type StatusFilter = 'all' | 'in_progress' | 'completed' | 'not_started';

export function ManholeListScreen() {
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
    db.items.where('kind').equals('manhole').toArray(),
  );
  const captures = useLiveQuery(() => db.captures.toArray());

  // Debounce search 150ms (AGENTS.md 8.2)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const results = useMemo(() => {
    if (!items || !captures) return [];
    let filtered = items.filter((i) => !i.retired && i.kind === 'manhole');

    // Prefecture filter
    if (filters.prefectureCode) {
      filtered = filtered.filter((i) => i.prefectureCode === filters.prefectureCode);
    }

    // Status filter
    if (filters.status !== 'all') {
      filtered = filtered.filter((i) => {
        const itemCaptures = captures.filter((c) => c.itemId === i.id);
        const r = manholeCollected(itemCaptures);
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
    const map = new Map<string, boolean>();
    if (captures) {
      for (const c of captures) {
        const itemCaptures = captures.filter((x) => x.itemId === c.itemId);
        map.set(c.itemId, manholeCollected(itemCaptures).collected);
      }
    }
    return map;
  }, [captures]);

  const collectedCount = results.filter(
    (i) => capturedMap.get(i.id) ?? false,
  ).length;
  const totalCount = results.length;
  const progress = totalCount === 0 ? 0 : collectedCount / totalCount;

  const handleItemPress = useCallback(
    (id: string) => {
      navigate(`/manholes/${id}`);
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
        <h1 className={styles.title}>{t('manholes.title')}</h1>
        <button
          className="icon-btn"
          onClick={() => setFilterOpen(true)}
          aria-label={t('manholes.filter')}
        >
          <SlidersHorizontal size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.searchRow}>
        <SearchField
          placeholder={t('manholes.searchPlaceholder')}
          value={searchQuery}
          onChange={setSearchQuery}
        />
      </div>

      <div className={styles.countContainer}>
        <span className={styles.countLabel}>
          {t('manholes.collectedCount', {
            collected: collectedCount,
            total: totalCount,
          })}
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

      <div className={styles.grid}>
        {results.map((item) => {
          const collected = capturedMap.get(item.id) ?? false;
          const prefecture = prefectureByCode(item.prefectureCode);
          const cityName = item.city.en ?? item.city.ja ?? '';

          return (
            <div
              key={item.id}
              className={styles.collectionCard}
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
                <Silhouette kind="manhole" className={styles.silhouette} />
                {collected && (
                  <span className="check-badge check-badge--corner" aria-hidden="true" />
                )}
              </div>
              <div className={styles.body}>
                <div className={styles.name}>{item.names.en ?? item.names.ja ?? ''}</div>
                <div className={styles.city}>
                  {prefecture ? prefecture.names.en : ''} · {cityName}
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
