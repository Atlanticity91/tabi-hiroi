import { useTranslation } from 'react-i18next';
import { Stamp, ChevronRight } from '@/components';
import styles from './tipsFlow.module.css';

type TipKind = 1 | 2 | 3;

interface Step {
  title: string;
  text: string;
}

const TIPS: Record<TipKind, { title: string; steps: Step[] }> = {
  1: {
    title: 'tips.title1',
    steps: [
      {
        title: 'tips.step1Title',
        text: 'tips.step1Text',
      },
    ],
  },
  2: {
    title: 'tips.title2',
    steps: [
      {
        title: 'tips.step2Title',
        text: 'tips.step2Text',
      },
    ],
  },
  3: {
    title: 'tips.title3',
    steps: [
      {
        title: 'tips.step3Title',
        text: 'tips.step3Text',
      },
    ],
  },
};

interface TipsFlowProps {
  currentTip: TipKind;
  onComplete: () => void;
  onSkip: () => void;
  onNext: (tip: TipKind) => void;
}

export function TipsFlow({
  currentTip,
  onComplete,
  onSkip,
  onNext,
}: TipsFlowProps) {
  const { t } = useTranslation();
  const tip = TIPS[currentTip];
  const isLast = currentTip === 3;

  const handlePrimary = isLast
    ? onComplete
    : () => onNext((currentTip + 1) as TipKind);

  return (
    <div className="tips" role="none">
      <div className={styles.header}>
        <div className={styles.dots}>
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              className={`${styles.dot} ${
                n === currentTip ? styles.dotActive : ''
              }`}
              aria-label={`Tip ${n} of 3`}
              aria-pressed={n === currentTip}
            />
          ))}
        </div>
        <button className={styles.skipBtn} onClick={onSkip} aria-label={t('tips.skip')}>
          {t('tips.skip')}
        </button>
      </div>

      <div className={styles.body}>
        <p className={styles.tipNumber}>{t('tips.tip', { n: currentTip })}</p>
        <h2 className={styles.tipTitle}>{t(tip.title)}</h2>

        {currentTip === 1 ? (
          <div className={styles.illustrationGround}>
            <div className={styles.illustration1}>
              <Stamp size={36} strokeWidth={2} aria-hidden="true" />
            </div>
          </div>
        ) : (
          <div className={styles.illustrationPanelWrapper}>
            <div className={styles.illustrationPanel}>
              <Stamp size={40} strokeWidth={2} aria-hidden="true" />
              <div className={`${styles.corner} ${styles.cornerTL}`} />
              <div className={`${styles.corner} ${styles.cornerTR}`} />
              <div className={`${styles.corner} ${styles.cornerBL}`} />
              <div className={`${styles.corner} ${styles.cornerBR}`} />
            </div>
          </div>
        )}

        <div className={styles.steps}>
          {tip.steps.map((step, i) => (
            <div key={i} className={styles.step}>
              <div className={styles.stepIcon}>
                <Stamp size={26} strokeWidth={2} aria-hidden="true" />
              </div>
              <div className={styles.stepText}>
                <div className={styles.stepTitle}>{t(step.title)}</div>
                <div className={styles.stepBody}>{t(step.text)}</div>
              </div>
            </div>
          ))}
        </div>

        <button className={styles.primaryBtn} onClick={handlePrimary}>
          {isLast ? t('tips.startCollecting') : t('tips.nextTip')}
          <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default TipsFlow;
