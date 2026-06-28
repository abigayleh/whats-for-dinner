"use client"

import styles from './styles.module.scss';
import CalendarNav from './components/CalendarNav';
import MealCalendarGrid from './components/MealCalendarGrid';
import RecipePickerModal from './components/RecipePickerModal';
import type { Day } from './components/types';
import { useMealCalendar } from './hooks/useMealCalendar';
import { useRecipePicker } from './hooks/useRecipePicker';
import { useAuth } from '../AuthContext';

export default function MealPlanner() {
  const {
    user,
    getFamilyUserIdsForCurrentUser,
    getUserRecipes,
    getMyRecipes,
    getUserFolders,
    reorderUserFolders,
  } = useAuth();

  const {
    weekDates,
    weekRangeLabel,
    canMoveBackward,
    canMoveForward,
    handlePreviousWeek,
    handleNextWeek,
  } = useMealCalendar();

  const {
    calendarMeals,
    recipePickerOpen,
    recipePickerLoading,
    recipePickerTab,
    activeMealCell,
    myRecipeOptions,
    favoriteOptions,
    wantToTryOptions,
    folderGroups,
    servingsModalOpen,
    pendingRecipeSelection,
    pendingServings,
    setPendingServings,
    setRecipePickerTab,
    openRecipePicker,
    closeRecipePicker,
    handleSelectRecipeForCell,
    confirmRecipeSelectionForCell,
    cancelRecipeSelectionForCell,
    handleDeleteMealPlanForCell,
    reorderFolders,
  } = useRecipePicker({
    apiKey: process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY || '',
    currentUserId: user?.uid,
    getFamilyUserIdsForCurrentUser,
    getUserRecipes,
    getMyRecipes,
    getUserFolders,
    reorderUserFolders,
  });

  const getMealByType = (day: Day, type: string) => {
    return day.meals.find((meal) => meal.type.toLowerCase() === type.toLowerCase());
  };

  const visibleMealPlan: Day[] = Array.from({ length: weekDates.length }, (_value, index) => ({
    day: `Day ${index + 1}`,
    meals: [],
  }));

  return (
    <div className={styles.page}>
      <div className={styles.panel}>
        <h1 className={styles.title}>Weekly Meal Planner</h1>

        <CalendarNav
          weekRangeLabel={weekRangeLabel}
          canMoveBackward={canMoveBackward}
          canMoveForward={canMoveForward}
          onPreviousWeek={handlePreviousWeek}
          onNextWeek={handleNextWeek}
        />

        <MealCalendarGrid
          weekDates={weekDates}
          visibleMealPlan={visibleMealPlan}
          calendarMeals={calendarMeals}
          onOpenRecipePicker={openRecipePicker}
          onDeleteMealPlan={handleDeleteMealPlanForCell}
          getMealByType={getMealByType}
        />

        <RecipePickerModal
          open={recipePickerOpen}
          loading={recipePickerLoading}
          activeMealType={activeMealCell?.mealType}
          pickerTab={recipePickerTab}
          myRecipeOptions={myRecipeOptions}
          favoriteOptions={favoriteOptions}
          wantToTryOptions={wantToTryOptions}
          folderGroups={folderGroups}
          onReorderFolders={reorderFolders}
          onClose={closeRecipePicker}
          onTabChange={setRecipePickerTab}
          onSelectRecipe={handleSelectRecipeForCell}
          servingsModalOpen={servingsModalOpen}
          pendingRecipeSelection={pendingRecipeSelection}
          pendingServings={pendingServings}
          onPendingServingsChange={setPendingServings}
          onConfirmSelection={confirmRecipeSelectionForCell}
          onCancelSelection={cancelRecipeSelectionForCell}
        />
      </div>
    </div>
  );
}
