import type { ReactNode } from 'react';

export interface RecipeRatingProps {
  recipeId: string;
  userRating?: number;
  cookTime?: number;
  isMyRecipe?: boolean;
  // Saved Recipes cards: show the user's own rating (empty when unrated) and let
  // them set it here. Browse leaves this off and keeps the read-only score.
  ratingEditable?: boolean;
  actions?: ReactNode;
}
