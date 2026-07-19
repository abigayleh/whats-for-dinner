"use client";

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import { useToast } from '../ToastContext';
import { ratingToStars, starsToRating } from '../utils/recipeRating';

// The signed-in user's own 0–5 star rating for a recipe, backed by userRecipes.rating
// (0–100). Clearing the last rating on an otherwise-empty doc deletes it, by design.
export function useUserRating(recipeId: string, isMyRecipe = false) {
  const { user, addRecipeToUser, getUserRecipeById } = useAuth();
  const { showToast } = useToast();
  const [stars, setStars] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !recipeId) {
      setStars(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    const fetchRating = async () => {
      try {
        const data = await getUserRecipeById(recipeId, { isMyRecipe });
        if (active) setStars(ratingToStars(data?.rating));
      } catch (error) {
        console.error('Error fetching rating:', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchRating();
    return () => {
      active = false;
    };
  }, [recipeId, user, getUserRecipeById, isMyRecipe]);

  const saveStars = useCallback(
    async (next: number | null) => {
      const previous = stars;
      setStars(next);
      try {
        await addRecipeToUser(recipeId, 'rating', starsToRating(next), { isMyRecipe });
      } catch (error) {
        console.error('Error saving rating:', error);
        setStars(previous);
        showToast('Could not save your rating. Please try again.');
      }
    },
    [addRecipeToUser, recipeId, isMyRecipe, stars, showToast]
  );

  return { stars, saveStars, loading, canRate: Boolean(user) };
}
