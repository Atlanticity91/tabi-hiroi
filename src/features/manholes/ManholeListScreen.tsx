import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, SlidersHorizontal, Check } from '@/components';
import { SearchField } from '@/components';
import { db } from '@/db/db';
import { manholeCollected } from '@/domain/rules';
import { searchItems } from '@/domain/search';
import { prefectureByCode } from '@/data/prefectures';
import { ManholeArt } from '@/components';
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

  // Build per-item captured state + thumb blob (gallery-size, 320px)
  const itemData = useMemo(() => {
    const map = new Map<string, { collected: boolean; thumbBlob?: Blob }>();
    if (captures) {
      for (const item of results) {
        const itemCaptures = captures.filter((c) => c.itemId === item.id);
        const r = manholeCollected(itemCaptures);
        const lastCapture = itemCaptures[itemCaptures.length - 1];
        map.set(item.id, {
          collected: r.collected,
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
      if (data.collected && data.thumbBlob) {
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
    (i) => itemData.get(i.id)?.collected ?? false,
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
          const data = itemData.get(item.id);
          const collected = data?.collected ?? false;
          const prefecture = prefectureByCode(item.prefectureCode);
          const cityName = item.city.en ?? item.city.ja ?? '';
          const thumbUrl = collected ? thumbUrls.get(item.id) : undefined;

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
                {thumbUrl ? (
                  <img src={thumbUrl} alt="" className={styles.collectionThumb} />
                ) : (
                  <ManholeArt size={104} />
                )}
                {collected && (
                  <button
                    className="check-badge check-badge--corner"
                    aria-label={t('manholeDetail.collected')}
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

export default ManholeListScreen;
