import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { X, ChevronRight, MapPin, LocateFixed, Check } from '@/components';
import { db } from '@/db/db';
import { nearestItems } from '@/domain/geo';
import { manholeCollected, singleStampCollected, multiStampProgress } from '@/domain/rules';
import { prefectureByCode } from '@/data/prefectures';
import { PhotoPlaceholder, useObjectUrl } from '@/components';
import styles from './nearbyPicker.module.css';

interface NearbyItemData {
  id: string;
  kind: 'manhole' | 'stamp';
  name: string;
  prefectureName: string;
  cityName: string;
  distanceM: number;
  collected: boolean;
  captured: number;
  total: number;
  colors?: string[];
  thumbBlob?: Blob;
}

export function NearbyPickerScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState(false);
  const [items, setItems] = useState<NearbyItemData[]>([]);

  const allItems = useLiveQuery(() => db.items.toArray());
  const captures = useLiveQuery(() => db.captures.toArray());

  const computeNearby = useMemo(() => {
    return (lat: number, lng: number) => {
      if (!allItems || !captures) return;
      const nearby = nearestItems(
        allItems
          .filter((i) => !i.retired)
          .map((i) => ({
            lat: i.location.lat,
            lng: i.location.lng,
            id: i.id,
            kind: i.kind === 'manhole' ? 'manhole' : 'stamp',
            name: i.names.en ?? i.names.ja ?? '',
          })),
        lat,
        lng,
      );

      const viewItems: NearbyItemData[] = nearby.map((item) => {
        const srcItem = allItems.find((i) => i.id === item.id)!;
        const itemCaptures = captures.filter((c) => c.itemId === srcItem.id);
        let collected: boolean;
        let capturedCount: number;
        let total: number;
        let colors: string[] | undefined;
        let thumbBlob: Blob | undefined;

        if (srcItem.kind === 'manhole') {
          const r = manholeCollected(itemCaptures);
          collected = r.collected;
          capturedCount = r.captured;
          total = r.total;
        } else if (srcItem.kind === 'stamp-single') {
          const r = singleStampCollected(itemCaptures);
          collected = r.collected;
          capturedCount = r.captured;
          total = r.total;
        } else {
          const r = multiStampProgress(srcItem.colors, itemCaptures);
          collected = r.collected;
          capturedCount = r.captured;
          total = r.total;
          colors = srcItem.colors;
        }

        if (collected && itemCaptures.length > 0) {
          thumbBlob = itemCaptures[itemCaptures.length - 1].thumbBlob;
        }

        const prefecture = prefectureByCode(srcItem.prefectureCode);
        const cityName = srcItem.city.en ?? srcItem.city.ja ?? '';
        const name = srcItem.names.en ?? srcItem.names.ja ?? '';

        return {
          id: srcItem.id,
          kind: srcItem.kind === 'manhole' ? 'manhole' : 'stamp',
          name,
          prefectureName: prefecture ? prefecture.names.en : '',
          cityName,
          distanceM: item.distanceM,
          collected,
          captured: capturedCount,
          total,
          colors,
          thumbBlob,
        };
      });

      setItems(viewItems);
    };
  }, [allItems, captures]);

  // One-shot geolocation on open (AGENTS.md 4.1).
  const hasGeolocation = typeof navigator !== 'undefined' && !!navigator.geolocation;

  if (!hasGeolocation) {
    setLocationError(true);
    setLocating(false);
  }

  useEffect(() => {
    if (!hasGeolocation) return;

    let cancelled = false;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        const { latitude, longitude } = pos.coords;
        computeNearby(latitude, longitude);
        setLocating(false);
      },
      () => {
        if (cancelled) return;
        setLocationError(true);
        setLocating(false);
      },
      { timeout: 10_000 },
    );

    return () => {
      cancelled = true;
    };
  }, [computeNearby, hasGeolocation]);

  const formatDistance = (m: number): string => {
    if (m < 1000) return `${Math.round(m)} m`;
    return `${(m / 1000).toFixed(1)} km`;
  };

  const handleItemPress = useCallback(
    (item: NearbyItemData) => {
      if (item.kind === 'manhole') {
        navigate(`/scan/manhole/${item.id}`);
      } else if (item.colors && item.colors.length > 1) {
        navigate(`/scan/stamp/${item.id}/color`);
      } else {
        navigate(`/scan/stamp/${item.id}`);
      }
    },
    [navigate],
  );

  const handleNoneOfThese = useCallback(() => {
    navigate('/');
  }, [navigate]);

  const handleTryAgain = useCallback(() => {
    setLocating(true);
    setLocationError(false);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          computeNearby(pos.coords.latitude, pos.coords.longitude);
          setLocating(false);
        },
        () => {
          setLocationError(true);
          setLocating(false);
        },
        { timeout: 10_000 },
      );
    } else {
      setLocationError(true);
      setLocating(false);
    }
  }, [computeNearby]);

  if (locating) {
    return (
      <div className={styles.screen}>
        <header className={styles.header}>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={handleNoneOfThese}
            aria-label={t('common.close')}
          >
            <X size={22} strokeWidth={2} aria-hidden="true" />
          </button>
          <h1 className={styles.title}>{t('scan.title')}</h1>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={handleNoneOfThese}
            aria-label={t('common.close')}
          >
            <X size={22} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>
        <div className={styles.locating}>
          <LocateFixed size={24} strokeWidth={2} aria-hidden="true" />
          <p className={styles.locatingText}>{t('scan.finding')}</p>
        </div>
        <button
          className="btn-secondary"
          onClick={handleNoneOfThese}
          style={{
            position: 'fixed',
            bottom: '100px',
            left: '20px',
            right: '20px',
            maxWidth: 440,
            margin: '0 auto',
          }}
        >
          {t('scan.noneOfThese')}
        </button>
      </div>
    );
  }

  if (locationError || items.length === 0) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}>
          <Check size={48} strokeWidth={2} aria-hidden="true" />
        </div>
        <h2 className={styles.emptyTitle}>{t('scan.noneNearby')}</h2>
        <p className={styles.emptyText}>{t('scan.noneNearbyText')}</p>
        <button className="btn-text" onClick={handleTryAgain}>
          <X size={18} strokeWidth={2} aria-hidden="true" /> {t('scan.tryAgain')}
        </button>
        <button
          className="btn-primary"
          onClick={handleNoneOfThese}
          style={{
            position: 'fixed',
            bottom: '100px',
            left: '20px',
            right: '20px',
            maxWidth: 440,
            margin: '0 auto',
          }}
        >
          {t('scan.backToHome')}
        </button>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={handleNoneOfThese}
          aria-label={t('common.close')}
        >
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className={styles.title}>{t('scan.title')}</h1>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={handleNoneOfThese}
          aria-label={t('common.close')}
        >
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.note}>
        <LocateFixed size={16} strokeWidth={2} aria-hidden="true" />
        <span className={styles.noteText}>{t('scan.nearby')}</span>
      </div>

      <div className={styles.list}>
        {items.map((item) => (
          <NearbyItem
            key={item.id}
            item={item}
            formatDistance={formatDistance}
            onPress={handleItemPress}
          />
        ))}
      </div>

      <button
        className="btn-secondary"
        onClick={handleNoneOfThese}
        style={{
          position: 'fixed',
          bottom: '100px',
          left: '20px',
          right: '20px',
          maxWidth: 440,
          margin: '0 auto',
        }}
      >
        {t('scan.noneOfThese')}
      </button>
    </div>
  );
}

interface NearbyItemProps {
  item: NearbyItemData;
  formatDistance: (m: number) => string;
  onPress: (item: NearbyItemData) => void;
}

function NearbyItem({ item, formatDistance, onPress }: NearbyItemProps) {
  const thumbUrl = useObjectUrl(item.thumbBlob);
  const subtitle =
    item.kind === 'stamp' && item.colors
      ? `Stamp · ${item.cityName} · ${item.captured} / ${item.total}`
      : `Manhole · ${item.cityName}`;

  return (
    <button className={styles.nearbyItem} onClick={() => onPress(item)}>
      <div className={styles.thumbWrap}>
        {thumbUrl ? (
          <img src={thumbUrl} alt="" className={styles.thumb} />
        ) : (
          <PhotoPlaceholder className={styles.silhouette} />
        )}
        {item.collected ? (
          <Check size={20} strokeWidth={2} className={styles.collectedBadge} aria-hidden="true" />
        ) : (
          <ChevronRight size={16} strokeWidth={2} className={styles.chevron} aria-hidden="true" />
        )}
      </div>
      <div className={styles.body}>
        <div className={styles.name}>{item.name}</div>
        <div className={styles.subtitle}>{subtitle}</div>
      </div>
      <div className={styles.distance}>
        <MapPin size={12} strokeWidth={2} aria-hidden="true" />
        <span className={styles.distValue}>{formatDistance(item.distanceM)}</span>
      </div>
    </button>
  );
}
