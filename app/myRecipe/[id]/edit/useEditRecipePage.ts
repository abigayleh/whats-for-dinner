"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../AuthContext';
import { useRecipeForm } from '../../../hooks/useRecipeForm';
import { useGoBack } from '../../../hooks/useGoBack';
import { useClearSavedRecipesCache } from '../../../hooks/useClearSavedRecipesCache';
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
  const clearSavedRecipesCache = useClearSavedRecipesCache();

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
    if (hydratedKeyRef.current === hydrationKey) return;

    if (isFork) {
      if (!spoonacularRecipe) return;
      resetForm(spoonacularToFormInit(spoonacularRecipe));
    } else {
      if (!myRecipe) return;
      resetForm({
        title: myRecipe.name,
        servings: myRecipe.servings,
        imageUrl: myRecipe.imageUrl,
        ingredients: Array.isArray(myRecipe.ingredients) ? myRecipe.ingredients : [],
        ingredientSections: myRecipe.ingredientSections,
        steps: normalizeSteps(myRecipe.steps),
      });
    }

    hydratedKeyRef.current = hydrationKey;
  }, [isFork, hydrationKey, myRecipe, spoonacularRecipe, resetForm]);

  const handleSave = async () => {
    const payload = buildPayload();
    if (!payload) return;

    setIsSaving(true);
    try {
      clearSavedRecipesCache();

      if (isFork) {
        const { recipeId: newRecipeId } = await convertSpoonacularToMyRecipe(recipeId, payload);
        // The Spoonacular page this came from no longer owns the recipe, so replace
        // rather than go back to it.
        router.replace(`/myRecipe/${newRecipeId}`);
        return;
      }

      await updateMyRecipe(recipeId, payload);
      goBack();
    } catch (error) {
      console.error('Error saving recipe:', error);
      alert('Could not save your changes. Please try again.');
      setIsSaving(false);
    }
  };

  const loading = isFork ? isLoadingSpoonacular : isLoadingMyRecipe;

  return {
    form,
    loading,
    notFound: !loading && !(isFork ? spoonacularRecipe : myRecipe),
    isSaving,
    handleSave,
    handleCancel: goBack,
  };
}
