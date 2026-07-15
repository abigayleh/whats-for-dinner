import type { SpoonacularRecipeWithIngredients } from '../components/recipeFolders/spoonacularIngredients';

export interface CustomRecipeIngredient {
  measurement: string;
  quantity: number;
  name: string;
}

export interface RecipeStep {
  text: string;
  imageUrl?: string;
  isHeader?: boolean;
}

// Marks where an ingredient section header goes, e.g. {title: 'Icing', startIndex: 4}
// means "insert this header before ingredient index 4." Ingredients themselves stay a
// plain flat array so grocery lists/meal planner/unit conversion don't need to know
// sections exist at all.
export interface IngredientSectionMarker {
  title: string;
  startIndex: number;
}

export interface CustomRecipe {
  id?: string;
  imageUrl: string;
  name: string;
  recipeId: string;
  steps: RecipeStep[];
  ingredients: CustomRecipeIngredient[];
  ingredientSections?: IngredientSectionMarker[];
  userId?: string;
  servings?: number;
  cookTime?: number | null;
  order?: number;
}

// Older recipes stored steps as plain strings — this tolerates both shapes at read time.
export function normalizeStep(step: string | RecipeStep): RecipeStep {
  return typeof step === 'string' ? { text: step } : step;
}

export function normalizeSteps(steps: Array<string | RecipeStep> | undefined): RecipeStep[] {
  return (steps || []).map(normalizeStep);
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
  rating?: number | null;
  userId?: string;
}

// The signed-in user's own 0–100 ratings, keyed by `userRatingKey`. Lives beside the
// recipes rather than on them: it's per-user data, and myRecipes holds raw recipe docs.
export type UserRatingMap = Record<string, number>;

export interface SavedRecipesCacheData {
  savedRecipes: Recipe[];
  wantToTry: Recipe[];
  myRecipes: CustomRecipe[];
  folders: FolderWithResolvedRecipes[];
  ratings?: UserRatingMap;
}

export interface FolderRecipeRef {
  recipeId: string;
  isMyRecipe: boolean;
}

// Folders nest exactly one level: `parentId` absent = top-level, present = subfolder of that id.
export interface UserFolder {
  id?: string;
  name: string;
  recipes: FolderRecipeRef[];
  userId: string;
  order?: number;
  parentId?: string;
}

export interface ResolvedFolderRecipe {
  recipeId: string;
  title: string;
  image: string;
  isMyRecipe: boolean;
  ingredients?: string[];
  spoonacularScore?: number;
  readyInMinutes?: number;
}

export interface FolderWithResolvedRecipes {
  id?: string;
  name: string;
  userId: string;
  recipes: FolderRecipeRef[];
  resolvedRecipes: ResolvedFolderRecipe[];
  order?: number;
  parentId?: string;
}
