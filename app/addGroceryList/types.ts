import type { Dispatch, SetStateAction } from 'react';
import type { CustomRecipe } from '../savedRecipes/types';

export interface GroceryListFormData {
  title: string;
  items: string[];
  itemInput: string;
}

export type MealTypeLabel = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';

export interface MealPlanRecord {
  id: string;
  userId: string;
  recipeId: string;
  isMyRecipe: boolean;
  servings?: number;
  date: string;
  type: string;
  recipeTitle?: string;
  recipeImage?: string;
}

export interface SpoonacularIngredient {
  amount?: number;
  unit?: string;
  name?: string;
  nameClean?: string;
  originalName?: string;
}

export interface SpoonacularRecipe {
  id: string | number;
  servings?: number;
  extendedIngredients?: SpoonacularIngredient[];
}

export interface AggregatedIngredient {
  name: string;
  unit: string;
  quantity: number | null;
}

export interface UseMealPlanGeneratorParams {
  userId?: string;
  items: string[];
  setItems: (nextItems: string[]) => void;
  syncCheckedItems: (nextItems: string[]) => void;
  getFamilyUserIdsForCurrentUser: () => Promise<string[] | undefined>;
  getMyRecipes: () => Promise<CustomRecipe[]>;
}

export interface UseMealPlanGeneratorResult {
  isGenerateModalOpen: boolean;
  isLoadingMealPlans: boolean;
  isGeneratingFromMealPlan: boolean;
  mealPlanError: string;
  mealPlans: MealPlanRecord[];
  mealPlansByDateType: Map<string, MealPlanRecord>;
  rangeStart: string;
  rangeEnd: string;
  rangeSelectionAnchor: string;
  currentWeekStart: Date;
  weekDates: Date[];
  weekRangeLabel: string;
  canMoveBackward: boolean;
  canMoveForward: boolean;
  selectedRangeMealPlanCount: number;
  setRangeStart: Dispatch<SetStateAction<string>>;
  setRangeEnd: Dispatch<SetStateAction<string>>;
  setRangeSelectionAnchor: Dispatch<SetStateAction<string>>;
  openGenerateModal: () => Promise<void>;
  closeGenerateModal: () => void;
  handlePreviousWeek: () => void;
  handleNextWeek: () => void;
  handleCalendarDateSelect: (dateKey: string) => void;
  generateFromMealPlans: () => Promise<void>;
  getDateKey: (value: Date) => string;
}
