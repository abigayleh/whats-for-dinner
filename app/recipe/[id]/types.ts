export interface Ingredient {
  id: string;
  original: string;
  amount: number;
  unit: string;
  name?: string;
  nameClean?: string;
  originalName?: string;
}

export interface Recipe {
  id: string;
  title: string;
  image: string;
  servings: number;
  readyInMinutes: number;
  spoonacularScore: number;
  instructions: string;
  extendedIngredients: Ingredient[];
}