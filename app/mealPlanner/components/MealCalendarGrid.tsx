import { Fragment } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import styles from './MealCalendarGrid.module.scss';
import type { MealCalendarGridProps } from './types';

const CALENDAR_MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;

const mealTypeClassMap: Record<string, string> = {
  Breakfast: styles.breakfast,
  Lunch: styles.lunch,
  Dinner: styles.dinner,
  Snacks: styles.snacks,
};

export default function MealCalendarGrid({
  weekDates,
  visibleMealPlan,
  calendarMeals,
  onOpenRecipePicker,
  onDeleteMealPlan,
  getMealByType,
}: MealCalendarGridProps) {
  const router = useRouter();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handleCellActivate = (
    meal: { id: string; isMyRecipe?: boolean } | undefined,
    date: Date,
    dayIndex: number,
    mealTypeLabel: string,
    isPastDate: boolean
  ) => {
    if (isPastDate) {
      return;
    }

    if (meal) {
      const hasNumericId = /^\d+$/.test(String(meal.id));
      const treatAsMyRecipe = typeof meal.isMyRecipe === 'boolean' ? meal.isMyRecipe : !hasNumericId;
      const targetPath = treatAsMyRecipe ? `/myRecipe/${meal.id}` : `/recipe/${meal.id}`;
      router.push(targetPath);
      return;
    }

    onOpenRecipePicker(date, dayIndex, mealTypeLabel);
  };

  return (
    <div className={styles.calendarWrap}>
      <div className={styles.calendarGrid}>
        <div className={styles.cornerCell}>Meal Type</div>
        {weekDates.map((date, index) => (
          <div key={index} className={styles.dayHeaderCell}>
            {new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }).format(date)}
          </div>
        ))}

        {CALENDAR_MEAL_TYPES.map((mealTypeLabel) => (
          <Fragment key={mealTypeLabel}>
            <div className={`${styles.mealTypeHeaderCell} ${mealTypeClassMap[mealTypeLabel]}`}>
              {mealTypeLabel}
            </div>
            {visibleMealPlan.map((day, dayIndex) => {
              const cellDate = weekDates[dayIndex];
              const dateKey = cellDate?.toISOString().slice(0, 10);
              const normalizedCellDate = new Date(cellDate);
              normalizedCellDate.setHours(0, 0, 0, 0);
              const isPastDate = normalizedCellDate < today;
              const calendarMeal = dateKey ? calendarMeals[`${dateKey}:${mealTypeLabel.toLowerCase()}`] : undefined;
              const generatedMeal = getMealByType(day, mealTypeLabel);
              const meal = calendarMeal || generatedMeal;

              return (
                <div
                  key={`${dayIndex}-${mealTypeLabel}`}
                  data-testid="meal-cell"
                  data-date={dateKey}
                  data-meal={mealTypeLabel.toLowerCase()}
                  className={`${styles.mealCell} ${mealTypeClassMap[mealTypeLabel]} ${isPastDate ? styles.mealCellDisabled : ''}`}
                  onClick={() => handleCellActivate(meal, cellDate, dayIndex, mealTypeLabel, isPastDate)}
                  role="button"
                  tabIndex={isPastDate ? -1 : 0}
                  aria-disabled={isPastDate}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleCellActivate(meal, cellDate, dayIndex, mealTypeLabel, isPastDate);
                    }
                  }}
                >
                  {meal ? (
                    <>
                      {meal.img ? (
                        <Image src={meal.img} width={220} height={140} alt={meal.title} />
                      ) : (
                        <div className={styles.mealImagePlaceholder}>No image</div>
                      )}
                      {dateKey && meal.mealPlanId && (
                        <button
                          type="button"
                          className={styles.deleteMealPlanBtn}
                          onClick={async (event) => {
                            event.stopPropagation();
                            await onDeleteMealPlan(dateKey, mealTypeLabel);
                          }}
                          aria-label="Delete planned meal"
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </button>
                      )}
                    </>
                  ) : (
                    <div className={styles.emptyCell}>No meal planned</div>
                  )}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
