import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ManholeArt, StampArt } from '@/components';
import styles from './collection.module.css';

export function CollectionScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="screen">
      <header className={styles.header}>
        <h1 className={styles.title}>{t('collection.title')}</h1>
      </header>

      <div className={styles.categoryCards}>
        <a
          href="/manholes"
          className={styles.categoryCard}
          onClick={(e) => {
            e.preventDefault();
            navigate('/manholes');
          }}
        >
          <div className={styles.artPanel}>
            <ManholeArt size={78} />
          </div>
          <div className={styles.categoryBody}>
            <h2 className={styles.categoryName}>{t('collection.manholeCovers')}</h2>
            <span className={styles.explore}>{t('collection.explore')}&nbsp;&rarr;</span>
          </div>
          <ChevronRight size={18} strokeWidth={2} className={styles.chevron} aria-hidden="true" />
        </a>
        <a
          href="/stamps"
          className={styles.categoryCard}
          onClick={(e) => {
            e.preventDefault();
            navigate('/stamps');
          }}
        >
          <div className={styles.artPanel}>
            <StampArt kind="multi" size={78} />
          </div>
          <div className={styles.categoryBody}>
            <h2 className={styles.categoryName}>{t('collection.stamps')}</h2>
            <span className={styles.explore}>{t('collection.explore')}&nbsp;&rarr;</span>
          </div>
          <ChevronRight size={18} strokeWidth={2} className={styles.chevron} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

export default CollectionScreen;
