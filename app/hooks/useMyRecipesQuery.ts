'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db } from '../firebaseConfig';
import { fetchDocsForFamily } from '../auth/familyData';
import { useAuth } from '../AuthContext';
import { normalizeUserIdList } from '../auth/userRecipesCache';
import type { CustomRecipe } from '../savedRecipes/types';

export const myRecipesQueryKey = (userId: string, familyUserIds: string[]) =>
  ['myRecipes', { userId, familyUserIds }] as const;

// Reactive read of every custom recipe doc for the family — keyed identically to the
// imperative getMyRecipes, so both share one cache entry. Mirrors useUserRecipesQuery.
export function useMyRecipesQuery() {
  const { user, familyUserIds } = useAuth();
  const userId = user?.uid ?? '';
  const ids = useMemo(() => normalizeUserIdList(userId, familyUserIds), [userId, familyUserIds]);

  return useQuery({
    queryKey: myRecipesQueryKey(userId, ids),
    queryFn: () => fetchDocsForFamily(db, 'recipes', ids) as Promise<CustomRecipe[]>,
    enabled: Boolean(userId) && ids.length > 0,
  });
}
