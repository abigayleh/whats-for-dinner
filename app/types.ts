export interface Recipe {
  id: string;
  title: string;
  image: string;
  spoonacularScore: number;
  readyInMinutes: number;
}

export interface BrowseRecipesCacheData {
  recipes: Recipe[];
  cachedAt: number;
}

export interface BrowseRecipesFiltersCacheData {
  protein: number[];
  carbs: number[];
  fat: number[];
  sugar: number[];
  cookingTime: number[];
  price: number[];
  ingredients: string[];
  cuisines: string[];
  diets: string[];
  blacklists: string[];
  mealTypes: string[];
  search: string;
}
