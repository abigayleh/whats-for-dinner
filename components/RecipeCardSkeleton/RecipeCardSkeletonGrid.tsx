import appStyles from '../../app/styles.module.scss';
import styles from './RecipeCardSkeleton.module.scss';

export default function RecipeCardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className={appStyles.cardsGrid} aria-busy="true" aria-live="polite" aria-label="Loading recipes">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.card} aria-hidden="true">
          <div className={`${styles.image} ${styles.shimmer}`} />
          <div className={styles.content}>
            <div className={`${styles.line} ${styles.shimmer}`} />
            <div className={`${styles.line} ${styles.lineShort} ${styles.shimmer}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
