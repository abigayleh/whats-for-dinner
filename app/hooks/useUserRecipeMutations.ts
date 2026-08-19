'use client';

import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import { writeUserRecipe } from '../auth/userRecipesWrite';
import {
  applyUserRecipeToggleToList,
  normalizeUserIdList,
  userRecipesQueryKey,
  type UserRecipeDoc,
  type UserRecipeWrite,
} from '../auth/userRecipesCache';
import type { Recipe } from '../savedRecipes/types';
import { captureError } from '../lib/captureError';

type ToggleVars = { recipeId: string | number; isMyRecipe?: boolean; ratingValue?: number | null };

// Favorite/wantToTry/rating writes as optimistic mutations: patch the shared
// userRecipes cache in onMutate, roll back the snapshot on error, invalidate on
// settle. The write and the optimistic patch both run through userRecipesCache,
// so the cache can't drift from Firestore.
function useUserRecipeMutation(recipeType: UserRecipeWrite['recipeType']) {
  const queryClient = useQueryClient();
  const { user, familyUserIds } = useAuth();
  const userId = user?.uid ?? '';
  const queryKey = useMemo(
    () => userRecipesQueryKey(userId, normalizeUserIdList(userId, familyUserIds)),
    [userId, familyUserIds]
  );

  return useMutation({
    mutationFn: ({ recipeId, isMyRecipe, ratingValue }: ToggleVars) =>
      writeUserRecipe(recipeId, recipeType, ratingValue, { isMyRecipe: Boolean(isMyRecipe) }),
    onMutate: async ({ recipeId, isMyRecipe, ratingValue }: ToggleVars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<UserRecipeDoc[]>(queryKey);
      queryClient.setQueryData<UserRecipeDoc[]>(queryKey, (old) =>
        applyUserRecipeToggleToList(old, {
          userId,
          recipeId: String(recipeId),
          isMyRecipe: Boolean(isMyRecipe),
          recipeType,
          ratingValue,
        })
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useUserRecipeMutation', recipeType });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['userRecipes'] }),
        queryClient.invalidateQueries({ queryKey: ['userRecipeById'] }),
      ]),
  });
}

export const useToggleFavorite = () => useUserRecipeMutation('favorite');
export const useToggleWantToTry = () => useUserRecipeMutation('wantToTry');
export const useSetRating = () => useUserRecipeMutation('rating');

// Favorite/wantToTry reorder as an optimistic mutation: stamp the dragged order's index onto
// each doc's order field in the shared cache, matching reorderFavoriteRecipes/
// reorderWantToTryRecipes' Firestore batch write, so a drag shows immediately.
function useReorderUserRecipeList(orderField: 'favoriteOrder' | 'wantToTryOrder') {
  const queryClient = useQueryClient();
  const { user, familyUserIds, reorderFavoriteRecipes, reorderWantToTryRecipes } = useAuth();
  const userId = user?.uid ?? '';
  const queryKey = useMemo(
    () => userRecipesQueryKey(userId, normalizeUserIdList(userId, familyUserIds)),
    [userId, familyUserIds]
  );
  const persist = orderField === 'favoriteOrder' ? reorderFavoriteRecipes : reorderWantToTryRecipes;

  return useMutation({
    mutationFn: (nextOrder: Recipe[]) => persist(nextOrder.map((recipe) => String(recipe.docId || ''))),
    onMutate: async (nextOrder: Recipe[]) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<UserRecipeDoc[]>(queryKey);
      const orderByDocId = new Map(nextOrder.map((recipe, index) => [String(recipe.docId || ''), index]));
      queryClient.setQueryData<UserRecipeDoc[]>(queryKey, (old) =>
        (old ?? []).map((doc) =>
          orderByDocId.has(String(doc.id || ''))
            ? { ...doc, [orderField]: orderByDocId.get(String(doc.id || '')) }
            : doc
        )
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useSetRating' });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['userRecipes'] }),
  });
}

export const useReorderFavorites = () => useReorderUserRecipeList('favoriteOrder');
export const useReorderWantToTry = () => useReorderUserRecipeList('wantToTryOrder');
