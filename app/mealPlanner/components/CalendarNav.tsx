import styles from './CalendarNav.module.scss';
import type { CalendarNavProps } from './types';

export default function CalendarNav({
  weekRangeLabel,
  canMoveBackward,
  canMoveForward,
  onPreviousWeek,
  onNextWeek,
}: CalendarNavProps) {
  return (
    <div className={styles.calendarNavRow}>
      <div className={styles.calendarNavButtons}>
        <span className={styles.weekRange}>{weekRangeLabel}</span>
        <button
          className={styles.nextWeekBtn}
          onClick={onPreviousWeek}
          disabled={!canMoveBackward}
        >
          Previous Week
        </button>
      </div>
      <button
        className={styles.nextWeekBtn}
        onClick={onNextWeek}
        disabled={!canMoveForward}
      >
        Next Week
      </button>
    </div>
  );
}
