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
    onError: (_error, _vars, context) => {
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
