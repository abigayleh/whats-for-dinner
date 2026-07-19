'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db } from '../firebaseConfig';
import { fetchDocsForFamily } from '../auth/familyData';
import { useAuth } from '../AuthContext';
import { normalizeUserIdList } from '../auth/userRecipesCache';
import type { UserFolder } from '../savedRecipes/types';

export const userFoldersQueryKey = (userId: string, familyUserIds: string[]) =>
  ['userFolders', { userId, familyUserIds }] as const;

// Reactive read of every folder doc for the family — keyed identically to the imperative
// getUserFolders, so both share one cache entry. Mirrors useUserRecipesQuery. Pass
// `{ enabled: false }` to hold the fetch until it's needed (e.g. a folder modal opens),
// so recipe cards don't each read folders just by mounting.
export function useUserFoldersQuery(options: { enabled?: boolean } = {}) {
  const { user, familyUserIds } = useAuth();
  const userId = user?.uid ?? '';
  const ids = useMemo(() => normalizeUserIdList(userId, familyUserIds), [userId, familyUserIds]);

  return useQuery({
    queryKey: userFoldersQueryKey(userId, ids),
    queryFn: () => fetchDocsForFamily(db, 'folders', ids) as Promise<UserFolder[]>,
    enabled: Boolean(userId) && ids.length > 0 && options.enabled !== false,
  });
}
