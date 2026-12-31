import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, ChevronDown } from '@/components';

import { prefectureNames } from '@/data/prefectures';
import styles from './filterSheet.module.css';

type StatusFilter = 'all' | 'in_progress' | 'completed' | 'not_started';

const STATUS_FILTERS: StatusFilter[] = ['all', 'in_progress', 'completed', 'not_started'];

interface FilterSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (filters: { status: StatusFilter; prefectureCode: string | null }) => void;
  resultCount: number;
}

export function FilterSheet({
  isOpen,
  onClose,
  onApply,
  resultCount,
}: FilterSheetProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [prefectureCode, setPrefectureCode] = useState<string | null>(null);

  const langs = prefectureNames('en');

  if (!isOpen) return null;

  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet">
        <div className="sheet__handle" aria-hidden="true" />
        <div className={styles.sheetHeader}>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <X size={22} strokeWidth={2} aria-hidden="true" />
          </button>
          <h2 className="bar-title">{t('filter.title')}</h2>
          <button
            className="btn-text"
            onClick={() => {
              setStatus('all');
              setPrefectureCode(null);
            }}
          >
            {t('filter.reset')}
          </button>
        </div>

        {/* Status chips */}
        <div className={styles.sheetLabel}>{t('filter.status')}</div>
        <div className={styles.statusChips}>
          {STATUS_FILTERS.map((s) => {
            const selected = status === s;
            return (
              <button
                key={s}
                className={`chip ${selected ? 'chip--selected' : ''}`}
                onClick={() => setStatus(s)}
                aria-pressed={selected}
              >
                {t(`filter.${s}`)}
              </button>
            );
          })}
        </div>

        {/* Prefecture select */}
        <div className={styles.sheetLabel}>{t('filter.prefecture')}</div>
        <div className={styles.prefectureCard}>
          <select
            value={prefectureCode ?? ''}
            onChange={(e) => setPrefectureCode(e.target.value || null)}
            className={styles.prefectureSelect}
          >
            <option value="">{t('filter.allPrefectures')}</option>
            {langs.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
          <ChevronDown size={18} strokeWidth={2} aria-hidden="true" className={styles.prefectureChevron} />
        </div>

        <div className={styles.applyBar}>
          <button
            className="btn-primary"
            onClick={() => onApply({ status, prefectureCode })}
          >
            {t('filter.showResults', { count: resultCount })}
          </button>
        </div>
      </div>
    </>
  );
}
