'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getSpoonacularRecipesByIds } from '../utils/spoonacularRecipeCache';
import type { SpoonacularBulkRecipe } from '../savedRecipes/types';

// Reactive wrapper around the imperative bulk Spoonacular fetch (which owns its own
// sessionStorage cache) so favorites/wantToTry/folders hydration recomputes whenever the
// id set changes, instead of only running once on mount.
export function useSavedSpoonacularDetails(ids: string[]) {
  const sortedIds = useMemo(() => [...ids].sort(), [ids]);

  return useQuery({
    queryKey: ['spoonacularBulk', { ids: sortedIds }],
    queryFn: () =>
      getSpoonacularRecipesByIds<SpoonacularBulkRecipe>(sortedIds, process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY || ''),
    enabled: sortedIds.length > 0,
    staleTime: 60 * 1000,
  });
}
