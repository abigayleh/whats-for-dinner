export interface FilterProps {
  protein: number[];
  updateProtein: (_event: Event, newValue: number | number[]) => void;
  carbs: number[];
  updateCarbs: (_event: Event, newValue: number | number[]) => void;
  fat: number[];
  updateFat: (_event: Event, newValue: number | number[]) => void;
  sugar: number[];
  updateSugar: (_event: Event, newValue: number | number[]) => void;
  cookingTime: number[];
  updateCookingTime: (_event: Event, newValue: number | number[]) => void;
  price: number[];
  updatePrice: (_event: Event, newValue: number | number[]) => void;
  ingredients: string[];
  updateIngredients: (newValue: string[]) => void;
  cuisines: string[];
  updateCuisines: (newValue: string[]) => void;
  diets: string[];
  updateDiets: (newValue: string[]) => void;
  blacklists: string[];
  updateBlacklists: (newValue: string[]) => void;
  mealTypes: string[];
  updateMealTypes: (newValue: string[]) => void;
}

export interface SearchResult {
  name: string;
}