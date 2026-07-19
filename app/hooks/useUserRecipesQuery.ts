'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db } from '../firebaseConfig';
import { fetchDocsForFamily } from '../auth/familyData';
import { useAuth } from '../AuthContext';
import {
  normalizeUserIdList,
  sameUserRecipe,
  userRecipesQueryKey,
  type UserRecipeDoc,
} from '../auth/userRecipesCache';

// Reactive read of every userRecipes doc for the family — the subscription the
// imperative getUserRecipes never provided. Keyed identically to getUserRecipes,
// so both share one cache entry and setQueryData from the mutations updates this.
export function useUserRecipesQuery() {
  const { user, familyUserIds } = useAuth();
  const userId = user?.uid ?? '';
  const ids = useMemo(() => normalizeUserIdList(userId, familyUserIds), [userId, familyUserIds]);

  return useQuery({
    queryKey: userRecipesQueryKey(userId, ids),
    queryFn: () => fetchDocsForFamily(db, 'userRecipes', ids) as Promise<UserRecipeDoc[]>,
    enabled: Boolean(userId) && ids.length > 0,
  });
}

// A single recipe's saved status, read from the shared cache instead of a
// per-card fetch. Returns falsy defaults while the query is loading or the doc
// doesn't exist (a recipe that's never been saved has no doc).
export function useUserRecipeStatus(recipeId: string | number, isMyRecipe = false) {
  const { data, isLoading } = useUserRecipesQuery();
  return useMemo(() => {
    const doc = data?.find((d) => sameUserRecipe(d.recipeId, d.isMyRecipe, String(recipeId), isMyRecipe));
    return {
      favorite: Boolean(doc?.favorite),
      wantToTry: Boolean(doc?.wantToTry),
      rating: doc?.rating ?? null,
      loading: isLoading,
    };
  }, [data, isLoading, recipeId, isMyRecipe]);
}
