import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Share2, MapPin, Camera, ManholeArt } from '@/components';
import { db } from '@/db/db';
import { manholeCollected } from '@/domain/rules';
import { prefectureByCode } from '@/data/prefectures';
import { useObjectUrl } from '@/components';
import styles from './manholeDetail.module.css';

export function ManholeDetailScreen() {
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

  const capture = useMemo(() => {
    if (!item || !captures) return undefined;
    const itemCaptures = captures.filter((c) => c.itemId === item.id);
    return itemCaptures[itemCaptures.length - 1];
  }, [item, captures]);

  const prefecture = prefectureByCode(item?.prefectureCode ?? '');
  const cityName = item?.city.en ?? item?.city.ja ?? '';
  const name = item?.names.en ?? item?.names.ja ?? '';
  const description = item?.description.en ?? item?.description.ja ?? '';
  const anecdote =
    item && item.kind === 'manhole'
      ? (item.anecdote?.en ?? item.anecdote?.ja)
      : undefined;

  const displayUrl = useObjectUrl(capture?.displayBlob);

  const takenAt = capture
    ? new Date(capture.takenAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  const handleExport = () => {
    if (!capture?.fullBlob) return;
    const url = URL.createObjectURL(capture.fullBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tabihiroi_${item?.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleScan = () => {
    navigate(`/scan/manhole/${id}`);
  };

  const handleViewOnMap = () => {
    navigate(`/map?focus=manhole:${id}`);
  };

  if (!item) {
    return (
      <div className={`screen ${styles.detailScreen}`}>
        <h1 className="page-title">{t('manholeDetail.title')}</h1>
        <p className="muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className={`screen ${styles.detailScreen}`}>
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
          className="icon-btn icon-btn--ghost"
          onClick={handleExport}
          aria-label={t('manholeDetail.exportPhoto')}
          disabled={!collected}
        >
          <Share2 size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.hero}>
        {collected && displayUrl ? (
          <div className={styles.heroImageWrap}>
            <img src={displayUrl} alt="" className={styles.heroPhoto} />
            <span className={styles.collectedOnBubble}>
              {t('manholeDetail.collectedOn', { date: takenAt })}
            </span>
          </div>
        ) : (
          <ManholeArt size={140} />
        )}
      </div>

      <div className={styles.delimiter} />

      <div className={styles.detailSheet}>
        <div className={styles.locationRow}>
          <MapPin size={16} strokeWidth={2} aria-hidden="true" />
          <span className={styles.locationText}>
            {prefecture ? prefecture.names.en : ''} · {cityName}
          </span>
        </div>

        <h1 className={styles.itemTitle}>
          {name}
          <span className={styles.statusPill}>
            {collected ? t('manholeDetail.collected') : t('common.inProgress')}
          </span>
        </h1>

        <p className={styles.description}>{description}</p>

        {anecdote ? (
          <div className={styles.noteCard}>
            <span className={styles.noteTitle}>{t('manholeDetail.anecdote')}</span>
            <p className={styles.noteText}>{anecdote}</p>
          </div>
        ) : null}
      </div>

      <div className={styles.detailActions}>
        <button
          className="btn-secondary"
          onClick={handleViewOnMap}
          aria-label={t('manholeDetail.viewOnMap')}
        >
          <MapPin size={20} strokeWidth={2} aria-hidden="true" />
          {t('manholeDetail.viewOnMap')}
        </button>
        <button
          className="btn-primary"
          onClick={handleScan}
          aria-label={t('manholeDetail.scan')}
        >
          <Camera size={20} strokeWidth={2} aria-hidden="true" />
          {t('manholeDetail.scan')}
        </button>
      </div>
    </div>
  );
}

export default ManholeDetailScreen;
