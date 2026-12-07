import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Share2, EllipsisVertical, MapPin, Camera } from '@/components';
import { db } from '@/db/db';
import { singleStampCollected } from '@/domain/rules';
import { prefectureByCode } from '@/data/prefectures';
import { useObjectUrl } from '@/components';
import type { Item } from '@/domain/types';
import styles from './singleStampDetail.module.css';

export function SingleStampDetailScreen() {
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
    return singleStampCollected(itemCaptures).collected;
  }, [item, captures]);

  const capture = useMemo(() => {
    if (!item || !captures) return undefined;
    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    return itemCaptures[itemCaptures.length - 1];
  }, [item, captures]);

  const displayUrl = useObjectUrl(capture?.displayBlob);
  const singleItem = item as Extract<Item, { kind: 'stamp-single' }> | undefined;
  const prefecture = prefectureByCode(singleItem?.prefectureCode ?? '');
  const cityName = singleItem?.city.en ?? singleItem?.city.ja ?? '';
  const name = singleItem?.names.en ?? singleItem?.names.ja ?? '';
  const funFact = singleItem?.funFact?.en ?? singleItem?.funFact?.ja;
  const description = item?.description.en ?? item?.description.ja ?? '';

  const takenAt = capture ? new Date(capture.takenAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }) : '';

  const handleExport = () => {
    if (!capture?.fullBlob || !item) return;
    const url = URL.createObjectURL(capture.fullBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tabihiroi_${item.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleScan = () => {
    navigate(`/stamps/${id}`);
  };

  const handleViewOnMap = () => {
    navigate(`/map?focus=stamp:${id}`);
  };

  if (!item) {
    return (
      <div className="screen">
        <h1 className="page-title">Loading…</h1>
      </div>
    );
  }

  return (
    <div className="screen">
      <header className={styles.hero}>
        <div className={styles.heroBar}>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={() => navigate(-1)}
            aria-label={t('common.back')}
          >
            <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={handleExport}
            aria-label={t('singleStampDetail.exportPhoto')}
            disabled={!collected}
          >
            <Share2 size={22} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={handleViewOnMap}
            aria-label={t('singleStampDetail.viewOnMap')}
          >
            <EllipsisVertical size={22} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        {collected && displayUrl ? (
          <img src={displayUrl} alt="" className={styles.heroPhoto} />
        ) : (
          <div className={styles.silhouetteHero} aria-hidden="true">
            ⬤
          </div>
        )}
      </header>

      <div className={styles.detailSheet}>
        <div className={styles.locationRow}>
          <MapPin size={16} strokeWidth={2} aria-hidden="true" />
          <span className={styles.locationText}>
            {prefecture ? prefecture.names.en : ''} · {cityName}
          </span>
        </div>

        <h1 className={styles.itemTitle}>
          {name}
          {collected ? (
            <span className={styles.collectedPill}>{t('singleStampDetail.collected')}</span>
          ) : null}
        </h1>

        <p className={styles.description}>{description}</p>

        {funFact ? (
          <div className={styles.funFactCard}>
            <span className={styles.funFactTitle}>{t('singleStampDetail.funFact')}</span>
            <p className={styles.funFactText}>{funFact}</p>
          </div>
        ) : null}

        {collected && takenAt ? (
          <p className={styles.collectedOn}>
            {t('singleStampDetail.collectedOn', { date: takenAt })}
          </p>
        ) : null}

        <div className={styles.detailActions}>
          {collected ? (
            <>
              <button
                className="btn-secondary"
                onClick={handleExport}
                aria-label={t('singleStampDetail.exportPhoto')}
              >
                <DownloadIcon /> {t('singleStampDetail.exportPhoto')}
              </button>
              <button
                className="btn-secondary"
                onClick={handleViewOnMap}
                aria-label={t('singleStampDetail.viewOnMap')}
              >
                <MapPinIcon /> {t('singleStampDetail.viewOnMap')}
              </button>
            </>
          ) : (
            <button
              className="btn-primary"
              onClick={handleScan}
              aria-label={t('singleStampDetail.scan')}
            >
              <Camera size={20} strokeWidth={2} aria-hidden="true" />
              {t('singleStampDetail.scan')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}
