/**
 * UpdateToast (AGENTS.md section 9).
 *
 * Shows a small "Update available" toast when a new service worker is ready.
 * User can click to reload and apply the update.
 */

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from '@/components';
import styles from './updateToast.module.css';

export function UpdateToast() {
  const { t } = useTranslation();
  const [showUpdate, setShowUpdate] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.ready.then((registration) => {
      if (!registration) return;

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            setShowUpdate(true);
          }
        });
      });
    });
  }, []);

  const handleReload = () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      });
      // Skip waiting if the new worker is in waiting state
      navigator.serviceWorker.addEventListener('statechange', (e) => {
        const target = e.target as ServiceWorker;
        if (target.state === 'installed') {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- skipWaiting is a ServiceWorker method not in TS lib types
          (target as any).skipWaiting?.();
        }
      });
    }
    window.location.reload();
  };

  const handleDismiss = () => {
    setShowUpdate(false);
  };

  if (!showUpdate) return null;

  return (
    <div className={styles.toast}>
      <div className={styles.toastBody}>
        <span className={styles.message}>{t('pwa.updateAvailable')}</span>
        <button
          className={styles.dismissBtn}
          onClick={handleDismiss}
          aria-label={t('common.close')}
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <button
        className={styles.updateBtn}
        onClick={handleReload}
      >
        {t('profile.updateNow')}
      </button>
    </div>
  );
}

export default UpdateToast;
