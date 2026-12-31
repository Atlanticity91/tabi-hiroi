import { useState, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { X, Zap, Image, Sun, Activity, Lock, Globe } from '@/components';
import { useCamera } from './useCamera';
import { setPending, clearPending } from './captureStore';
import { composeOverlay } from '@/services/overlay/composeOverlay';
import { overlayLayout } from '@/services/overlay/layout';
import { db } from '@/db/db';
import type { Item } from '@/domain/types';
import styles from './scan.module.css';

export function ScanScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id, color } = useParams<{ id: string; color?: string }>();

  const [item, setItem] = useState<Item | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const albumInputRef = useRef<HTMLInputElement>(null);

  const { error, supported, videoRef, canvasRef, capture } = useCamera();

  useEffect(() => {
    if (!id) return;
    db.items.get(id).then((it) => {
      if (it) setItem(it as Item);
    });
  }, [id]);

  const handleValidate = useCallback(async () => {
    if (!photoDataUrl || !item) return;

    const imgEl = document.createElement('img');
    imgEl.onload = async () => {
      const W = imgEl.naturalWidth || imgEl.width;
      const H = imgEl.naturalHeight || imgEl.height;

      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = W;
      fullCanvas.height = H;
      const fctx = fullCanvas.getContext('2d');
      if (!fctx) return;
      fctx.drawImage(imgEl, 0, 0, W, H);

      const layout = overlayLayout(W, H);
      const lang = i18n.language as 'en' | 'fr';
      const jaName = item.names.ja;
      const prefectureCity = `${item.city.en ?? item.city.ja ?? ''}`;

      composeOverlay(fctx, layout, {
        itemName: item.names.en ?? item.names.ja ?? '',
        japaneseName: jaName,
        prefectureCity,
        dateStr: new Date().toLocaleDateString(lang, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
        kind: item.kind === 'manhole' ? 'lid' : 'stamp',
      });

      const fullBlob = await new Promise<Blob>((res) =>
        fullCanvas.toBlob((b) => res(b!), 'image/jpeg', 0.82),
      );

      const cleanCanvas = document.createElement('canvas');
      cleanCanvas.width = W;
      cleanCanvas.height = H;
      const cctx = cleanCanvas.getContext('2d');
      if (!cctx) return;
      cctx.drawImage(imgEl, 0, 0, W, H);

      const dispScale = Math.min(1, 1024 / Math.max(W, H));
      const dispCanvas = document.createElement('canvas');
      dispCanvas.width = W * dispScale;
      dispCanvas.height = H * dispScale;
      const dctx = dispCanvas.getContext('2d');
      if (!dctx) return;
      dctx.drawImage(cleanCanvas, 0, 0, dispCanvas.width, dispCanvas.height);
      const displayBlob = await new Promise<Blob>((res) =>
        dispCanvas.toBlob((b) => res(b!), 'image/jpeg', 0.82),
      );

      const subjectSize = Math.min(W, H) * 0.67;
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 320;
      thumbCanvas.height = 320;
      const tctx = thumbCanvas.getContext('2d');
      if (!tctx) return;
      const sx = (W - subjectSize) / 2;
      const sy = (H - subjectSize) / 2;
      tctx.drawImage(
        cleanCanvas,
        sx,
        sy,
        subjectSize,
        subjectSize,
        0,
        0,
        320,
        320,
      );
      const thumbBlob = await new Promise<Blob>((res) =>
        thumbCanvas.toBlob((b) => res(b!), 'image/jpeg', 0.8),
      );

      const now = new Date().toISOString();
      const kind = item.kind === 'manhole' ? 'manhole' : 'stamp';

      setPending({
        itemId: item.id,
        kind,
        color: (color as string) || undefined,
        takenAt: now,
        fullBlob,
        displayBlob,
        thumbBlob,
        width: W,
        height: H,
      });

      setPhotoDataUrl(null);
      navigate('/scan/review');
    };
    imgEl.src = photoDataUrl;
  }, [photoDataUrl, item, color, i18n.language, navigate]);

  const handleShutter = useCallback(() => {
    const dataUrl = capture();
    if (dataUrl) {
      setPhotoDataUrl(dataUrl);
    }
  }, [capture]);

  const handleAlbum = useCallback(() => {
    albumInputRef.current?.click();
  }, []);

  const handleClose = useCallback(() => {
    clearPending();
    navigate(-1);
  }, [navigate]);

  const handleRetry = useCallback(() => {
    setPhotoDataUrl(null);
  }, []);

  if (!supported) {
    return (
      <div className={styles.screen}>
        <header className={styles.header}>
          <X size={22} strokeWidth={2} aria-hidden="true" />
          <h1 className={styles.title}>{t('scan.title')}</h1>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={handleClose}
            aria-label={t('common.close')}
          >
            <X size={22} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>
        <div className={styles.unavailable}>
          <p className={styles.errorText}>{error || 'Camera not available'}</p>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const url = URL.createObjectURL(file);
              setPhotoDataUrl(url);
            }}
          />
          <button
            className="btn-secondary"
            onClick={handleValidate}
            disabled={!photoDataUrl}
            style={{
              position: 'fixed',
              bottom: '100px',
              left: '20px',
              right: '20px',
              maxWidth: 440,
              margin: '0 auto',
            }}
          >
            {t('scan.validate')}
          </button>
          <button
            className="btn-secondary"
            onClick={handleRetry}
            style={{
              position: 'fixed',
              bottom: '30px',
              left: '20px',
              right: '20px',
              maxWidth: 440,
              margin: '0 auto',
            }}
          >
            {t('scan.retry')}
          </button>
          <button
            className="btn-secondary"
            onClick={handleClose}
            style={{
              position: 'fixed',
              bottom: '170px',
              left: '20px',
              right: '20px',
              maxWidth: 440,
              margin: '0 auto',
            }}
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={handleClose}
          aria-label={t('common.close')}
        >
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className={styles.title}>
          {item?.names.en ?? item?.names.ja ?? t('scan.title')}
        </h1>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={handleAlbum}
          aria-label={t('common.album')}
        >
          <Image size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <input
        ref={albumInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const url = URL.createObjectURL(file);
          setPhotoDataUrl(url);
        }}
      />

      <div className={styles.viewfinderWrap}>
        <video ref={videoRef} className={styles.video} autoPlay playsInline />
        <canvas ref={canvasRef} className={styles.canvas} />
        <div className={styles.frame}>
          <div className={`${styles.corner} ${styles.cornerTL}`} />
          <div className={`${styles.corner} ${styles.cornerTR}`} />
          <div className={`${styles.corner} ${styles.cornerBL}`} />
          <div className={`${styles.corner} ${styles.cornerBR}`} />
        </div>
      </div>

      <div className={styles.positionText}>{t('scan.position')}</div>

      <div className={styles.tipsCard}>
        <h3 className={styles.tipsTitle}>{t('scan.tips')}</h3>
        <div className={styles.tipList}>
          <div className={styles.tipItem}>
            <Sun size={16} strokeWidth={2} aria-hidden="true" />
            <span>Good lighting</span>
          </div>
          <div className={styles.tipItem}>
            <Activity size={16} strokeWidth={2} aria-hidden="true" />
            <span>Keep flat</span>
          </div>
          <div className={styles.tipItem}>
            <Lock size={16} strokeWidth={2} aria-hidden="true" />
            <span>Avoid glare</span>
          </div>
          <div className={styles.tipItem}>
            <Globe size={16} strokeWidth={2} aria-hidden="true" />
            <span>Hold steady</span>
          </div>
        </div>
        <div className={styles.switchRow}>
          <label className={styles.switchLabel}>{t('scan.autoDetect')}</label>
          <span
            className={`${styles.switchSwitch} ${styles.switchOff}`}
            aria-disabled="true"
            role="switch"
            aria-checked="false"
          >
            {t('scan.comingSoon')}
          </span>
        </div>
      </div>

      <div className={styles.controls}>
        <button
          className="icon-btn icon-btn--ghost"
          onClick={handleAlbum}
          aria-label={t('common.album')}
        >
          <Image size={22} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          className={styles.shutter}
          onClick={handleShutter}
          aria-label={t('common.scan')}
        />
        <button
          className="icon-btn icon-btn--ghost"
          onClick={() => {}}
          aria-label={t('common.flash')}
        >
          <Zap size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <button
        className="btn-primary"
        onClick={handleValidate}
        disabled={!photoDataUrl}
        style={{
          position: 'fixed',
          bottom: '110px',
          left: '20px',
          right: '20px',
          maxWidth: 440,
          margin: '0 auto',
        }}
      >
        {t('scan.validate')}
      </button>
    </div>
  );
}

export default ScanScreen;
