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
}

export interface Recipe {
  id: string;
  title: string;
  image: string;
  spoonacularScore?: number;
  readyInMinutes?: number;
  isMyRecipe?: boolean;
}

export interface UserRecipes {
  favorite: boolean;
  wantToTry: boolean;
  recipeId: string;
  isMyRecipe?: boolean;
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
}

export interface ResolvedFolderRecipe {
  recipeId: string;
  title: string;
  image: string;
  isMyRecipe: boolean;
}

export interface FolderWithResolvedRecipes {
  id?: string;
  name: string;
  userId: string;
  recipes: FolderRecipeRef[];
  resolvedRecipes: ResolvedFolderRecipe[];
}
