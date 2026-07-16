export interface UserRecipeRecord {
  recipeId: string;
  favorite?: boolean;
  wantToTry?: boolean;
}

export interface UseRecipePickerProps {
  apiKey: string;
  currentUserId?: string;
  getFamilyUserIdsForCurrentUser: () => Promise<string[]>;
  getUserRecipes: () => Promise<unknown>;
  getMyRecipes: () => Promise<unknown>;
  getUserFolders: () => Promise<unknown>;
}