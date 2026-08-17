"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../AuthContext';
import { useToast } from '../../../ToastContext';
import { RECIPE_VALIDATION_MESSAGE, useRecipeForm } from '../../../hooks/useRecipeForm';
import { useGoBack } from '../../../hooks/useGoBack';
import { useUserRating } from '../../../hooks/useUserRating';
import { useSaveRecipeRating } from '../../../hooks/useSaveRecipeRating';
import { starsToRating } from '../../../utils/recipeRating';
import type { CustomRecipe } from '../../../savedRecipes/types';
import { normalizeSteps } from '../../../savedRecipes/types';
import { useRecipeDetails } from '../../../recipe/[id]/hooks/useRecipeDetails';
import { spoonacularToFormInit } from './spoonacularToForm';

// Edits a custom recipe, or — in fork mode — a Spoonacular one, which saves as a
// brand new custom recipe rather than updating in place.
export function useEditRecipePage(recipeId: string, isFork: boolean) {
  const router = useRouter();
  const { getMyRecipeById, updateMyRecipe, convertSpoonacularToMyRecipe } = useAuth();
  const goBack = useGoBack(isFork ? `/recipe/${recipeId}` : `/myRecipe/${recipeId}`);
  const saveRating = useSaveRecipeRating();
  const { showToast } = useToast();
  // Forking reads the Spoonacular-keyed doc; editing reads the custom one.
  const { stars: savedStars, loading: isLoadingRating } = useUserRating(recipeId, !isFork);

  const [myRecipe, setMyRecipe] = useState<CustomRecipe | null>(null);
  const [isLoadingMyRecipe, setIsLoadingMyRecipe] = useState(!isFork);
  const [isSaving, setIsSaving] = useState(false);

  const { form, resetForm, buildPayload } = useRecipeForm();
  // Keyed by recipe so a route-param change re-hydrates instead of keeping the
  // previous recipe's values.
  const hydratedKeyRef = useRef<string | null>(null);
  const hydrationKey = `${isFork ? 'fork' : 'my'}:${recipeId}`;

  // Disabled for a custom recipe — an empty id leaves the Spoonacular query idle.
  const { recipe: spoonacularRecipe, loading: isLoadingSpoonacular } = useRecipeDetails(isFork ? recipeId : '');

  useEffect(() => {
    if (isFork || !recipeId) return;

    const fetchRecipe = async () => {
      try {
        const data = await getMyRecipeById(recipeId);
        setMyRecipe(data ? { ...data, steps: normalizeSteps(data.steps) } : null);
      } catch (error) {
        console.error('Failed to fetch custom recipe:', error);
        setMyRecipe(null);
      } finally {
        setIsLoadingMyRecipe(false);
      }
    };

    fetchRecipe();
  }, [getMyRecipeById, recipeId, isFork]);

  // Pre-fill once the source recipe lands, and only once — refetches must not
  // clobber edits already in progress.
  useEffect(() => {
    if (hydratedKeyRef.current === hydrationKey || isLoadingRating) return;

    if (isFork) {
      if (!spoonacularRecipe) return;
      // Your own rating wins over Spoonacular's score if you've already set one.
      const init = spoonacularToFormInit(spoonacularRecipe);
      resetForm({ ...init, rating: starsToRating(savedStars) ?? init.rating });
    } else {
      if (!myRecipe) return;
      resetForm({
        title: myRecipe.name,
        servings: myRecipe.servings,
        cookTime: myRecipe.cookTime,
        rating: starsToRating(savedStars),
        imageUrl: myRecipe.imageUrl,
        ingredients: Array.isArray(myRecipe.ingredients) ? myRecipe.ingredients : [],
        ingredientSections: myRecipe.ingredientSections,
        steps: normalizeSteps(myRecipe.steps),
      });
    }

    hydratedKeyRef.current = hydrationKey;
  }, [isFork, hydrationKey, myRecipe, spoonacularRecipe, savedStars, isLoadingRating, resetForm]);

  const handleSave = async () => {
    const payload = buildPayload();
    if (!payload) {
      showToast(RECIPE_VALIDATION_MESSAGE);
      return;
    }

    setIsSaving(true);
    try {
      // The rating is a best-effort second write on an already-saved recipe, so it stays
      // out of the critical path — awaiting a write that never settles would strand the
      // form on "Saving..." forever (same bug the Add Recipe page had).
      if (isFork) {
        const { recipeId: newRecipeId } = await convertSpoonacularToMyRecipe(recipeId, payload);
        // After the convert, which carries the pre-fork rating forward — so the form's
        // value is the one that sticks.
        void saveRating(String(newRecipeId), form.rating);
        // The Spoonacular page this came from no longer owns the recipe, so replace
        // rather than go back to it.
        router.replace(`/myRecipe/${newRecipeId}`);
        return;
      }

      await updateMyRecipe(recipeId, payload);
      void saveRating(recipeId, form.rating);
      goBack();
    } catch (error) {
      console.error('Error saving recipe:', error);
      showToast('Could not save your changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const loading = (isFork ? isLoadingSpoonacular : isLoadingMyRecipe) || isLoadingRating;

  return {
    form,
    loading,
    notFound: !loading && !(isFork ? spoonacularRecipe : myRecipe),
    isSaving,
    handleSave,
    handleCancel: goBack,
  };
}
