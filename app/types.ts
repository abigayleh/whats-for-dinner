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