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

export interface PickerRecipeOption {
  id: string;
  title: string;
  image: string;
  isMyRecipe?: boolean;
  ingredients?: string[];
}

export interface FolderPickerGroup {
  id: string;
  name: string;
  recipes: PickerRecipeOption[];
  order?: number;
}

export interface ActiveMealCell {
  dateKey: string;
  dayIndex: number;
  mealType: string;
}

export type PickerTab = 'myRecipes' | 'favorites' | 'wantToTry' | 'folders';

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
  loading: boolean;
  activeMealType?: string;
  pickerTab: PickerTab;
  myRecipeOptions: PickerRecipeOption[];
  favoriteOptions: PickerRecipeOption[];
  wantToTryOptions: PickerRecipeOption[];
  folderGroups: FolderPickerGroup[];
  onReorderFolders: (nextOrder: FolderPickerGroup[]) => Promise<void>;
  onClose: () => void;
  onTabChange: (tab: PickerTab) => void;
  onSelectRecipe: (recipe: PickerRecipeOption) => void | Promise<void>;
  servingsModalOpen: boolean;
  pendingRecipeSelection: PickerRecipeOption | null;
  pendingServings: number;
  onPendingServingsChange: (servings: number) => void;
  onConfirmSelection: () => void | Promise<void>;
  onCancelSelection: () => void;
}
