"use client";

import { useMemo } from 'react';
import type { FolderSearchOptions } from './types';

export function matchesRecipeSearch(search: string, title: string, ingredients?: string[]): boolean {
  const normalized = search.trim().toLowerCase();
  if (!normalized) return true;
  if (title.toLowerCase().includes(normalized)) return true;
  return (ingredients || []).some((ingredient) => ingredient.toLowerCase().includes(normalized));
}

export function useFolderSearch<F>({
  folders,
  folderSearch,
  folderSort,
  getFolderName,
  getFolderOrder,
  getFolderRecipeCount,
}: FolderSearchOptions<F>): F[] {
  return useMemo(() => {
    const normalizedFolderSearch = folderSearch.trim().toLowerCase();

    return [...folders]
      .filter((folder) => !normalizedFolderSearch || getFolderName(folder).toLowerCase().includes(normalizedFolderSearch))
      .sort((a, b) => {
        if (folderSort === 'a-z') {
          return getFolderName(a).localeCompare(getFolderName(b));
        }
        if (folderSort === 'mostRecipes') {
          return getFolderRecipeCount(b) - getFolderRecipeCount(a);
        }
        return (getFolderOrder(a) ?? 0) - (getFolderOrder(b) ?? 0);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folders, folderSearch, folderSort]);
}
