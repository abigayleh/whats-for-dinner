'use client';

import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import { normalizeUserIdList } from '../auth/userRecipesCache';
import { myRecipesQueryKey } from './useMyRecipesQuery';
import type { CustomRecipe } from '../savedRecipes/types';
import { captureError } from '../lib/captureError';

// Optimistically stamps `order` on the reordered set so a drag shows immediately instead of
// waiting for reorderMyRecipes' invalidated query to refetch — mirrors useReorderFavorites.
export function useReorderMyRecipes() {
  const queryClient = useQueryClient();
  const { user, familyUserIds, reorderMyRecipes } = useAuth();
  const userId = user?.uid ?? '';
  const queryKey = useMemo(
    () => myRecipesQueryKey(userId, normalizeUserIdList(userId, familyUserIds)),
    [userId, familyUserIds]
  );

  return useMutation({
    mutationFn: (nextOrder: CustomRecipe[]) => reorderMyRecipes(nextOrder.map((recipe) => String(recipe.id || ''))),
    onMutate: async (nextOrder: CustomRecipe[]) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<CustomRecipe[]>(queryKey);
      const orderById = new Map(nextOrder.map((recipe, index) => [String(recipe.id || ''), index]));
      queryClient.setQueryData<CustomRecipe[]>(queryKey, (old) =>
        (old ?? []).map((recipe) =>
          orderById.has(String(recipe.id || '')) ? { ...recipe, order: orderById.get(String(recipe.id || '')) } : recipe
        )
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useReorderMyRecipes' });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['myRecipes'] }),
  });
}
