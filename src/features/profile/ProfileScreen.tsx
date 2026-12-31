/**
 * ProfileScreen (AGENTS.md section 6).
 *
 * Profile screen with sections:
 * - Language (select UI language)
 * - Backup and data (export/import backup, export all photos, storage usage)
 * - Catalogue (check for updates, version)
 * - About (replay tips, version, licence)
 */

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { zip } from 'fflate';
import { db } from '@/db/db';
import { getMeta, setMeta } from '@/db/db';
import { syncCatalogue, getCatalogueVersion, getCatalogueCheckedAt, isCatalogueUpdateDue } from '@/services/catalogueSync';
import styles from './profile.module.css';

interface ProfileSectionProps {
  title: string;
  children: React.ReactNode;
}

export function ProfileSection({ title, children }: ProfileSectionProps) {
  return (
    <div className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <div className={styles.sectionBody}>{children}</div>
    </div>
  );
}

export function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [lang, setLang] = useState(i18n.language);
  const [catalogueVersion, setCatalogueVersion] = useState<string>('');
  const [catalogueLastChecked, setCatalogueLastChecked] = useState<string>('');
  const [storageUsed, setStorageUsed] = useState<string>('0 B');

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  // Load meta + storage estimate on mount
  useEffect(() => {
    const loadMeta = async () => {
      const langVal = await getMeta('lang');
      if (langVal) {
        setLang(langVal);
        i18n.changeLanguage(langVal);
      }
      const catVersion = await getCatalogueVersion();
      if (catVersion) setCatalogueVersion(catVersion);
      const catChecked = await getCatalogueCheckedAt();
      if (catChecked) setCatalogueLastChecked(catChecked);

      // Estimate IndexedDB storage used (AGENTS.md 4.4)
      if ('storage' in navigator && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        setStorageUsed(formatBytes(est.usage ?? 0));
      }

      // Auto-check catalogue on app start when online (AGENTS.md 8.1)
      if (navigator.onLine && (await isCatalogueUpdateDue())) {
        try {
          const result = await syncCatalogue();
          if (!result.error && result.updated > 0) {
            const version = await getCatalogueVersion();
            if (version) setCatalogueVersion(version);
            const checked = await getCatalogueCheckedAt();
            if (checked) setCatalogueLastChecked(checked);
          }
        } catch {
          // Silent failure for auto-check
        }
      }
    };
    loadMeta();

    // Re-check catalogue when coming back online (AGENTS.md 8.1)
    const handleOnline = async () => {
      if ((await isCatalogueUpdateDue())) {
        try {
          const result = await syncCatalogue();
          if (!result.error && result.updated > 0) {
            const version = await getCatalogueVersion();
            if (version) setCatalogueVersion(version);
            const checked = await getCatalogueCheckedAt();
            if (checked) setCatalogueLastChecked(checked);
          }
        } catch {
          // Silent failure
        }
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [i18n]);

  const handleLangChange = async (newLang: string) => {
    await setMeta('lang', newLang);
    await i18n.changeLanguage(newLang);
    setLang(newLang);
  };

  const handleExportBackup = async () => {
    // Export backup to IndexedDB -> ZIP -> saveFile
    try {
      const items = await db.items.toArray();
      const captures = await db.captures.toArray();
      const lang = await getMeta('lang');
      const schemaVersion = await getMeta('schemaVersion');
      const exportedAt = new Date().toISOString();

      const manifest = {
        app: 'TabiHiroi',
        schemaVersion,
        exportedAt,
        lang,
        items,
        captures: captures.map(c => ({
          key: c.key,
          itemId: c.itemId,
          color: c.color,
          takenAt: c.takenAt,
        })),
      };

      // Build ZIP with photos
      // For now, just save the manifest as a placeholder
      const manifestBlob = new Blob([JSON.stringify(manifest, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(manifestBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tabihiroi-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export backup failed:', err);
    }
  };

  const handleExportAllPhotos = async () => {
    // Export all photos as a ZIP of fullBlobs (AGENTS.md 4.5)
    try {
      const captures = await db.captures.toArray();
      if (captures.length === 0) {
        alert(t('profile.exportAllPhotosEmpty'));
        return;
      }

      const entries: Record<string, Uint8Array> = {};
      for (const cap of captures) {
        if (!cap.fullBlob) continue;
        const arrayBuffer = await cap.fullBlob.arrayBuffer();
        const fileName = `${cap.key}.jpg`;
        entries[fileName] = new Uint8Array(arrayBuffer) as unknown as Uint8Array;
      }

      // Also include a manifest
      const manifest = {
        app: 'TabiHiroi',
        exportedAt: new Date().toISOString(),
        count: captures.length,
      };
      const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2)) as unknown as Uint8Array;
      entries['manifest.json'] = manifestBytes;

      const zipBlob = await new Promise<Blob>((resolve) => {
        zip(entries, (err: Error | null, data: Uint8Array) => {
          if (err) {
            console.error('ZIP creation failed:', err);
            resolve(new Blob([], { type: 'application/zip' }));
            return;
          }
          resolve(new Blob([data as unknown as BlobPart], { type: 'application/zip' }));
        });
      });

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tabihiroi-photos-${new Date().toISOString().split('T')[0]}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export all photos failed:', err);
      alert(t('profile.exportAllPhotosFailed'));
    }
  };

  const handleImportBackup = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip,.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      try {
        const data = JSON.parse(text);
        if (data.items) {
          await db.items.bulkPut(data.items);
        }
        if (data.captures) {
          await db.captures.bulkPut(data.captures);
        }
        alert('Backup imported successfully');
      } catch {
        alert('Invalid backup file');
      }
    };
    input.click();
  };

  const handleCheckUpdates = async () => {
    try {
      const result = await syncCatalogue();
      if (result.error) {
        alert(`Catalogue check failed: ${result.error}`);
        return;
      }
      const version = await getCatalogueVersion();
      if (version) setCatalogueVersion(version);
      const checked = await getCatalogueCheckedAt();
      if (checked) setCatalogueLastChecked(checked);
      alert(result.updated > 0 ? `${result.updated} items updated` : 'Catalogue is up to date');
    } catch {
      alert('Catalogue check failed');
    }
  };

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>{t('profile.title')}</h1>
      </header>

      <ProfileSection title={t('profile.language')}>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.languageCurrent')}</span>
          <div className={styles.languageButtons}>
            <button
              className={lang === 'en' ? styles.selected : ''}
              onClick={() => handleLangChange('en')}
            >
              English
            </button>
            <button
              className={lang === 'fr' ? styles.selected : ''}
              onClick={() => handleLangChange('fr')}
            >
              Français
            </button>
          </div>
        </div>
      </ProfileSection>

      <ProfileSection title={t('profile.backupAndData')}>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.backupExport')}</span>
          <button className={styles.actionBtn} onClick={handleExportBackup}>
            {t('profile.backupExport')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.backupImport')}</span>
          <button className={styles.actionBtn} onClick={handleImportBackup}>
            {t('profile.backupImport')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.backupExportAll')}</span>
          <button className={styles.actionBtn} onClick={handleExportAllPhotos}>
            {t('profile.backupExportAll')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.storageUsedLabel')}</span>
          <span className={styles.value}>{storageUsed}</span>
        </div>
      </ProfileSection>

      <ProfileSection title={t('profile.catalogue')}>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.catalogueCheck')}</span>
          <button className={styles.actionBtn} onClick={handleCheckUpdates}>
            {t('profile.catalogueCheck')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.catalogueVersion')}</span>
          <span className={styles.value}>{catalogueVersion}</span>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.catalogueLastChecked')}</span>
          <span className={styles.value}>{catalogueLastChecked}</span>
        </div>
      </ProfileSection>

      <ProfileSection title={t('profile.about')}>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.aboutReplayTips')}</span>
          <button className={styles.actionBtn} onClick={() => navigate('/tips/1')}>
            {t('profile.aboutReplayTips')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.aboutVersion')}</span>
          <span className={styles.value}>1.0.0</span>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>{t('profile.aboutLicense')}</span>
          <span className={styles.value}>MIT</span>
        </div>
      </ProfileSection>
    </div>
  );
}

export default ProfileScreen;
