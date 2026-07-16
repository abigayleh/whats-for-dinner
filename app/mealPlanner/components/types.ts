import type { RecipeBrowserSelection, RecipeBrowserViewModel } from '../../components/recipeBrowser/types';

export interface Meal {
  id: string;
  title: string;
  type: string;
  img: string;
  isMyRecipe?: boolean;
  mealPlanId?: string;
}

export interface Day {
  day: string;
  meals: Meal[];
}

export interface ActiveMealCell {
  dateKey: string;
  dayIndex: number;
  mealType: string;
}

export interface CalendarNavProps {
  weekRangeLabel: string;
  canMoveBackward: boolean;
  canMoveForward: boolean;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
}

export interface MealCalendarGridProps {
  weekDates: Date[];
  visibleMealPlan: Day[];
  calendarMeals: Record<string, Meal>;
  onOpenRecipePicker: (date: Date, dayIndex: number, mealType: string) => void;
  onDeleteMealPlan: (dateKey: string, mealType: string) => Promise<void>;
  getMealByType: (day: Day, type: string) => Meal | undefined;
}

export interface RecipePickerModalProps {
  open: boolean;
  activeMealType?: string;
  viewModel: RecipeBrowserViewModel;
  onClose: () => void;
  onSelectRecipe: (recipe: RecipeBrowserSelection) => void | Promise<void>;
  servingsModalOpen: boolean;
  pendingRecipeSelection: RecipeBrowserSelection | null;
  pendingServings: number;
  onPendingServingsChange: (servings: number) => void;
  onConfirmSelection: () => void | Promise<void>;
  onCancelSelection: () => void;
}
