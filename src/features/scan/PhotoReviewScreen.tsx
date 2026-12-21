import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { X, Check, RefreshCw } from '@/components';
import { getPending, clearPending } from './captureStore';
import { db } from '@/db/db';
import { putCapture } from '@/db/repositories';
import { multiStampProgress } from '@/domain/rules';
import type { Item, StampColor } from '@/domain/types';
import styles from './photoReview.module.css';

export function PhotoReviewScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const pending = getPending();

  const handleRetake = useCallback(() => {
    clearPending();
    navigate(-1);
  }, [navigate]);

  const handleValidate = useCallback(async () => {
    if (!pending) return;

    const { itemId, kind, color, takenAt, fullBlob, displayBlob, thumbBlob, width, height } =
      pending;

    const capture = {
      key: kind === 'manhole'
        ? `manhole:${itemId}`
        : color
          ? `stamp:${itemId}:${color}`
          : `stamp:${itemId}`,
      itemId,
      color: (color as StampColor | undefined),
      takenAt,
      fullBlob,
      displayBlob,
      thumbBlob,
      width,
      height,
    };

      await putCapture(capture);

    if (kind === 'manhole') {
      navigate(`/manholes/${itemId}/collected`);
    } else {
      const item = await db.items.get(itemId);
      if (!item) return;
      const multiItem = item as Extract<Item, { kind: 'stamp-multi' }> | undefined;
      const itemKind = multiItem?.kind;
      if (itemKind === 'stamp-multi' && multiItem) {
        const itemCaptures = await db.captures.where('itemId').equals(itemId).toArray();
        const r = multiStampProgress(multiItem.colors as StampColor[], itemCaptures);
        if (r.collected) {
          navigate(`/stamps/${itemId}/completed`);
          return;
        }
      }
      navigate(`/stamps/${item.kind === 'stamp-single' ? 'single' : 'multi'}/${itemId}`);
    }
  }, [pending, navigate]);

  useEffect(() => {
    if (!pending) {
      navigate(-1);
    }
  }, [pending, navigate]);

  if (!pending) {
    return null;
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <X size={22} strokeWidth={2} aria-hidden="true" />
        <h1 className={styles.title}>{t('review.title')}</h1>
      </header>

      <div className={styles.photoWrap}>
        <img
          src={URL.createObjectURL(pending.fullBlob)}
          alt=""
          className={styles.photo}
        />
        <p className={styles.caption}>{t('review.caption')}</p>
      </div>

      <div className={styles.actions}>
        <button
          className="btn-secondary"
          onClick={handleRetake}
          aria-label={t('scan.retake')}
        >
          <RefreshCw size={20} strokeWidth={2} aria-hidden="true" />
          {t('scan.retake')}
        </button>
        <button
          className="btn-primary"
          onClick={handleValidate}
          aria-label={t('scan.validate')}
        >
          <Check size={20} strokeWidth={2} aria-hidden="true" />
          {t('scan.validate')}
        </button>
      </div>
    </div>
  );
}
