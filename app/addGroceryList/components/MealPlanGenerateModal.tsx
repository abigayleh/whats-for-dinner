import React from 'react';
import Image from 'next/image';
import styles from '../styles.module.scss';
import type { MealPlanRecord, MealTypeLabel, UseMealPlanGeneratorResult } from '../types';

const CALENDAR_MEAL_TYPES: MealTypeLabel[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

const mealTypeClassMap: Record<MealTypeLabel, string> = {
  Breakfast: styles.breakfast,
  Lunch: styles.lunch,
  Dinner: styles.dinner,
  Snacks: styles.snacks,
};

type MealPlanGenerateModalProps = {
  generator: UseMealPlanGeneratorResult;
};

export default function MealPlanGenerateModal({ generator }: MealPlanGenerateModalProps) {
  if (!generator.isGenerateModalOpen) return null;

  return (
    <div className={styles.modalOverlay} role="presentation" onClick={generator.closeGenerateModal}>
      <div className={styles.modalCard} role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <p className={styles.modalSubtitle}>Pick a date range and we will combine overlapping ingredients.</p>

        {generator.mealPlanError && <p className={styles.modalError}>{generator.mealPlanError}</p>}

        {generator.isLoadingMealPlans ? (
          <p>Loading meal plans...</p>
        ) : (
          <>
            <div className={styles.modalDateRow}>
              <label>
                Start Date
                <input
                  type="date"
                  value={generator.rangeStart}
                  onChange={(event) => {
                    generator.setRangeStart(event.target.value);
                    generator.setRangeSelectionAnchor('');
                  }}
                />
              </label>
              <label>
                End Date
                <input
                  type="date"
                  value={generator.rangeEnd}
                  onChange={(event) => {
                    generator.setRangeEnd(event.target.value);
                    generator.setRangeSelectionAnchor('');
                  }}
                />
              </label>
            </div>

            <div className={styles.miniCalendarWrap}>
              {generator.mealPlans.length === 0 ? (
                <p className={styles.miniCalendarEmpty}>No meal plans available yet.</p>
              ) : (
                <>
                  <div className={styles.calendarNavRow}>
                    <div className={styles.calendarNavButtons}>
                      <span className={styles.weekRange}>{generator.weekRangeLabel}</span>
                      <button
                        type="button"
                        className={styles.nextWeekBtn}
                        onClick={generator.handlePreviousWeek}
                        disabled={!generator.canMoveBackward}
                      >
                        Previous Week
                      </button>
                    </div>
                    <button
                      type="button"
                      className={styles.nextWeekBtn}
                      onClick={generator.handleNextWeek}
                      disabled={!generator.canMoveForward}
                    >
                      Next Week
                    </button>
                  </div>

                  <div className={styles.weeklyCalendarGrid}>
                    <div className={styles.cornerCell}>Meal Type</div>
                    {generator.weekDates.map((date) => {
                      const dateKey = generator.getDateKey(date);
                      const formattedDate = new Intl.DateTimeFormat('en-US', {
                        weekday: 'short',
                        month: 'numeric',
                        day: 'numeric',
                      }).format(date);

                      const isInSelectedRange =
                        Boolean(generator.rangeStart && generator.rangeEnd && dateKey >= generator.rangeStart && dateKey <= generator.rangeEnd);
                      const isRangeBoundary = dateKey === generator.rangeStart || dateKey === generator.rangeEnd;
                      const isAnchor = dateKey === generator.rangeSelectionAnchor;

                      return (
                        <button
                          key={dateKey}
                          type="button"
                          className={[
                            styles.dayHeaderCell,
                            isInSelectedRange ? styles.dayHeaderCellInRange : '',
                            isRangeBoundary ? styles.dayHeaderCellBoundary : '',
                            isAnchor ? styles.dayHeaderCellAnchor : '',
                          ].join(' ')}
                          onClick={() => generator.handleCalendarDateSelect(dateKey)}
                        >
                          {formattedDate}
                        </button>
                      );
                    })}

                    {CALENDAR_MEAL_TYPES.map((mealTypeLabel) => (
                      <React.Fragment key={mealTypeLabel}>
                        <div className={`${styles.mealTypeHeaderCell} ${mealTypeClassMap[mealTypeLabel]}`}>
                          {mealTypeLabel}
                        </div>
                        {generator.weekDates.map((date) => {
                          const dateKey = generator.getDateKey(date);
                          const meal = generator.mealPlansByDateType.get(
                            `${dateKey}:${mealTypeLabel.toLowerCase()}`
                          ) as MealPlanRecord | undefined;

                          return (
                            <div
                              key={`${dateKey}-${mealTypeLabel}`}
                              className={`${styles.weeklyMealCell} ${mealTypeClassMap[mealTypeLabel]}`}
                            >
                              {!meal ? (
                                <div className={styles.emptyCell}>No meal planned</div>
                              ) : meal.recipeImage ? (
                                <Image
                                  src={meal.recipeImage}
                                  width={110}
                                  height={76}
                                  alt={meal.recipeTitle || 'Planned meal image'}
                                  className={styles.weeklyMealImage}
                                />
                              ) : (
                                <div className={`${styles.emptyCell} ${styles.weeklyMealImagePlaceholder}`}>
                                  {meal.recipeTitle || 'Planned meal'}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.modalSecondaryButton}
                onClick={generator.closeGenerateModal}
                disabled={generator.isGeneratingFromMealPlan}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.modalPrimaryButton}
                onClick={generator.generateFromMealPlans}
                disabled={
                  generator.isGeneratingFromMealPlan ||
                  generator.isLoadingMealPlans ||
                  generator.selectedRangeMealPlanCount === 0
                }
              >
                {generator.isGeneratingFromMealPlan ? 'Generating...' : 'Add Ingredients'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
