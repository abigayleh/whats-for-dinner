import type { ReactNode } from 'react';

export interface RecipeRatingProps {
  recipeId: string;
  userRating?: number;
  cookTime?: number;
  isMyRecipe?: boolean;
  // Saved Recipes cards: show the user's own rating (empty when unrated) and let
  // them set it here. Browse leaves this off and keeps the read-only score.
  ratingEditable?: boolean;
  onFavoriteChange?: (recipeId: string, isFavorite: boolean) => void;
  onWantToTryChange?: (recipeId: string, isWantToTry: boolean) => void;
  onFolderChange?: (folderId: string, recipeId: string, isMyRecipe: boolean, added: boolean) => void;
  actions?: ReactNode;
}

export interface UserFolder {
  id?: string;
  name: string;
  recipes: { recipeId: string; isMyRecipe: boolean }[];
  userId: string;
}
