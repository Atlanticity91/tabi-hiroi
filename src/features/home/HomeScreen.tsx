import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { ManholeArt, StampArt } from '@/components';
import styles from './home.module.css';

export function HomeScreen() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<1 | 2>(1);
  const gridRef = useRef<HTMLDivElement>(null);

  // Measure available height to decide 1 vs 2 rows (AGENTS.md 6.3 Home)
  useEffect(() => {
    const measure = () => {
      if (!gridRef.current) {
        setRows(1);
        return;
      }
      const screenTopInset = 56;
      const tabBarHeight = 84;
      const bottomPadding = 16;
      const categoryCardHeight = 220;
      const viewportH = window.innerHeight;
      const remaining =
        viewportH - screenTopInset - categoryCardHeight - tabBarHeight - bottomPadding;
      setRows(remaining >= 260 ? 2 : 1);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const cardCount = rows === 1 ? 3 : 6;

  return (
    <div className="screen">
      <header className={styles.homeHeader}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className={styles.homeIcon} />
        <div>
          <h1 className={styles.title}>{t('home.title')}</h1>
          <p className={styles.tagline}>{t('tagline')}</p>
        </div>
      </header>

      <section className={styles.progressSection}>
        <h2 className={styles.sectionTitle}>{t('home.overallProgress')}</h2>
        <div
          className="card"
          style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 20 }}
        >
          <div className={styles.ringCard}>
            <svg width="110" height="110" className={styles.ringSvg}>
              <circle cx="55" cy="55" r="50" className={styles.ringTrack} />
              <circle cx="55" cy="55" r="50" className={styles.ringFill} />
            </svg>
            <span className={styles.ringPercent}>0%</span>
          </div>
          <div className={styles.counts}>
            <div className={styles.count}>
              <span className={styles.countLabel}>{t('home.manholeCovers')}</span>
              <span className={styles.countValue}>0 / 150</span>
            </div>
            <div className={styles.count}>
              <span className={styles.countLabel}>{t('home.stamps')}</span>
              <span className={styles.countValue}>0 / 200</span>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.categoriesSection}>
        <div className={styles.categoryCards}>
          <NavLink
            to="/manholes"
            className={({ isActive }) =>
              isActive ? `${styles.categoryCard} ${styles.categoryCardActive}` : styles.categoryCard
            }
          >
            <div className={styles.artPanel}>
              <ManholeArt size={56} />
            </div>
            <div className={styles.categoryBody}>
              <h2 className={styles.categoryName}>{t('home.manholeCovers')}</h2>
              <span className={styles.explore}>{t('home.explore')}&nbsp;&rarr;</span>
            </div>
          </NavLink>
          <NavLink
            to="/stamps"
            className={({ isActive }) =>
              isActive ? `${styles.categoryCard} ${styles.categoryCardActive}` : styles.categoryCard
            }
          >
            <div className={styles.artPanel}>
              <StampArt kind="multi" size={56} />
            </div>
            <div className={styles.categoryBody}>
              <h2 className={styles.categoryName}>{t('home.stamps')}</h2>
              <span className={styles.explore}>{t('home.explore')}&nbsp;&rarr;</span>
            </div>
          </NavLink>
        </div>
      </section>

      <section className={styles.recentSection}>
        <div className={styles.recentHeader}>
          <h2 className={styles.recentTitle}>{t('home.recentlyCollected')}</h2>
          <NavLink to="/manholes" className={styles.viewAll}>
            {t('home.viewAll')}
          </NavLink>
        </div>
        <div ref={gridRef} className={styles.recentGrid}>
          {Array.from({ length: cardCount }).map((_, i) => (
            <div key={i} className={styles.recentCell} data-testid="recent-cell">
              —
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
