"use client";

import { useCallback } from 'react';
import { useAuth } from '../AuthContext';
import { useToast } from '../ToastContext';
import { useUserRecipeStatus } from './useUserRecipesQuery';
import { useSetRating } from './useUserRecipeMutations';
import { ratingToStars, starsToRating } from '../utils/recipeRating';

// The signed-in user's own 0–5 star rating for a recipe, read from the shared userRecipes
// cache and written through the optimistic mutation — no local state to keep in sync.
export function useUserRating(recipeId: string, isMyRecipe = false) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { rating, loading } = useUserRecipeStatus(recipeId, isMyRecipe);
  const setRating = useSetRating();

  const saveStars = useCallback(
    (next: number | null) => {
      setRating.mutate(
        { recipeId, isMyRecipe, ratingValue: starsToRating(next) },
        { onError: () => showToast('Could not save your rating. Please try again.') }
      );
    },
    [setRating, recipeId, isMyRecipe, showToast]
  );

  return { stars: ratingToStars(rating), saveStars, loading, canRate: Boolean(user) };
}
