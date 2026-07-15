import type { ReactNode } from 'react';

export interface RecipeRatingProps {
  recipeId: string;
  userRating?: number;
  cookTime?: number;
  isMyRecipe?: boolean;
  onFavoriteChange?: (recipeId: string, isFavorite: boolean) => void;
  onWantToTryChange?: (recipeId: string, isWantToTry: boolean) => void;
  actions?: ReactNode;
}

export interface UserFolder {
  id?: string;
  name: string;
  recipes: { recipeId: string; isMyRecipe: boolean }[];
  userId: string;
}
