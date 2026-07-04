import type { SpoonacularRecipeWithIngredients } from '../components/recipeFolders/spoonacularIngredients';

export interface CustomRecipeIngredient {
  measurement: string;
  quantity: number;
  name: string;
}

export interface CustomRecipe {
  id?: string;
  imageUrl: string;
  name: string;
  recipeId: string;
  steps: string[];
  ingredients: CustomRecipeIngredient[];
  userId?: string;
  servings?: number;
  order?: number;
}

export interface Recipe {
  id: string;
  title: string;
  image: string;
  spoonacularScore?: number;
  readyInMinutes?: number;
  isMyRecipe?: boolean;
  ingredients?: string[];
  docId?: string;
  favoriteOrder?: number;
  wantToTryOrder?: number;
  notes?: string;
}

export type SpoonacularBulkRecipe = Recipe & SpoonacularRecipeWithIngredients;

export interface UserRecipes {
  favorite: boolean;
  wantToTry: boolean;
  recipeId: string;
  isMyRecipe?: boolean;
  favoriteOrder?: number;
  wantToTryOrder?: number;
  notes?: string;
}

export interface EditableIngredient {
  name: string;
  quantity: number;
  measurement: string;
}

export interface SavedRecipesCacheData {
  savedRecipes: Recipe[];
  wantToTry: Recipe[];
  myRecipes: CustomRecipe[];
  folders: FolderWithResolvedRecipes[];
}

export interface FolderRecipeRef {
  recipeId: string;
  isMyRecipe: boolean;
}

export interface UserFolder {
  id?: string;
  name: string;
  recipes: FolderRecipeRef[];
  userId: string;
  order?: number;
}

export interface ResolvedFolderRecipe {
  recipeId: string;
  title: string;
  image: string;
  isMyRecipe: boolean;
  ingredients?: string[];
}

export interface FolderWithResolvedRecipes {
  id?: string;
  name: string;
  userId: string;
  recipes: FolderRecipeRef[];
  resolvedRecipes: ResolvedFolderRecipe[];
  order?: number;
}
