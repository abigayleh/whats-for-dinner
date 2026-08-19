"use client";

import { useCallback } from 'react';
import { useAuth } from '../AuthContext';
import { starsToRating } from '../utils/recipeRating';
import { captureError } from '../lib/captureError';

// The recipe form writes to `recipes`, but a rating is per-user and lives in
// `userRecipes` — so saving one is a second write on the form's save path.
// Failures only log: the recipe itself already saved, and losing that would be worse.
export function useSaveRecipeRating() {
  const { addRecipeToUser } = useAuth();

  return useCallback(
    async (recipeId: string, stars: number | null, options: { isMyRecipe?: boolean } = {}) => {
      const { isMyRecipe = true } = options;
      try {
        await addRecipeToUser(recipeId, 'rating', starsToRating(stars), { isMyRecipe });
      } catch (error) {
        console.error('Failed to save rating:', error);
        captureError(error, { op: 'saveRecipeRating', collection: 'userRecipes' });
      }
    },
    [addRecipeToUser]
  );
}
