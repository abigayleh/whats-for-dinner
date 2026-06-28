export interface UserRecipeRecord {
  recipeId: string;
  favorite?: boolean;
  wantToTry?: boolean;
}

export interface FolderRecipeRef {
  recipeId: string;
  isMyRecipe: boolean;
}

export interface UserFolder {
  id?: string;
  name: string;
  recipes?: FolderRecipeRef[];
  order?: number;
}

export interface UseRecipePickerProps {
  apiKey: string;
  currentUserId?: string;
  getFamilyUserIdsForCurrentUser: () => Promise<string[]>;
  getUserRecipes: () => Promise<unknown>;
  getMyRecipes: () => Promise<unknown>;
  getUserFolders: () => Promise<unknown>;
  reorderUserFolders: (orderedFolderIds: string[]) => Promise<void>;
}