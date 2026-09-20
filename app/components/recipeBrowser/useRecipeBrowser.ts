"use client";

import { useEffect, useState } from 'react';
import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
} from '../../savedRecipes/types';
import type { FolderSortOption } from '../recipeFolders/types';
import { useFolderSearch } from '../recipeFolders/useFolderSearch';
import { mapCustomRecipeToRecipe, mapFolderRecipeToRecipe } from '../../savedRecipes/utils';
import type { RecipeSortOption } from './resolveVisibleRecipes';

const isFolderKey = (key: string) => key.startsWith('folder:');

// "All Recipes" is a standalone view — the deduped union of every saved list. It can't
// combine with a tab or folder, so a stored selection that pairs it with anything is invalid.
export const ALL_KEY = 'all';

// A selection is at most one core tab plus at most one folder; later keys of a kind win.
// 'all' overrides everything: if present, it's the only key.
export const normalizeFilterKeys = (keys: string[]) => {
  if (keys.includes(ALL_KEY)) return new Set([ALL_KEY]);
  const core = keys.filter((key) => !isFolderKey(key)).slice(-1);
  const folder = keys.filter(isFolderKey).slice(-1);
  return new Set([...core, ...folder]);
};

interface UseRecipeBrowserParams {
  myRecipes: CustomRecipe[];
  savedRecipes: Recipe[];
  wantToTry: Recipe[];
  folders: FolderWithResolvedRecipes[];
  // Re-runs the initial-selection resolver when it changes (e.g. the signed-in uid).
  persistenceIdentity?: string | null;
  // Returns the stored selection keys, or null to leave the selection untouched (identity not
  // ready yet). Omit entirely to default to "All Recipes" once on mount.
  resolveInitialSelection?: () => string[] | null;
  // Called by toggleFilterKey with the full next selection so callers can persist it.
  onSelectionPersist?: (keys: string[]) => void;
  initialRecipeSort?: RecipeSortOption;
}

// The browsing state + derivations shared by Saved Recipes and the Meal Planner picker:
// search/sort inputs, the multi-select filter keys, and every list the section renders.
export function useRecipeBrowser({
  myRecipes,
  savedRecipes,
  wantToTry,
  folders,
  persistenceIdentity,
  resolveInitialSelection,
  onSelectionPersist,
  initialRecipeSort = 'custom',
}: UseRecipeBrowserParams) {
  const [selectedFilterKeys, setSelectedFilterKeys] = useState<Set<string>>(new Set());
  const [folderSearch, setFolderSearch] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [folderSort, setFolderSort] = useState<FolderSortOption>('custom');
  const [recipeSort, setRecipeSort] = useState<RecipeSortOption>(initialRecipeSort);

  // Only top-level folders get tabs in the main row; subfolders surface under their parent.
  const topLevelFolders = folders.filter((folder) => !folder.parentId);

  const visibleFolders = useFolderSearch({
    folders: topLevelFolders,
    folderSearch,
    folderSort,
    getFolderName: (folder) => folder.name,
    getFolderOrder: (folder) => folder.order,
    getFolderRecipeCount: (folder) => folder.resolvedRecipes.length,
  });

  // Exactly one filter selected behaves like the old single-tab view (including drag-to-reorder).
  const singleSelectionKey = selectedFilterKeys.size === 1 ? Array.from(selectedFilterKeys)[0] : null;
  // At most one folder can ever be selected (see toggleFilterKey), but it may still be combined
  // with Favorites/Want to Try/My Recipes — so this stays set even when size > 1.
  const activeFolderKey = Array.from(selectedFilterKeys).find((key) => isFolderKey(key)) || null;
  const activeFolder = activeFolderKey
    ? folders.find((folder) => `folder:${folder.id || folder.name}` === activeFolderKey) || null
    : null;

  // The subfolder row belongs to the selected folder's parent when a subfolder is active, so it
  // stays put while moving between children instead of collapsing on every selection.
  const activeTopFolder = activeFolder?.parentId
    ? folders.find((folder) => folder.id === activeFolder.parentId) || null
    : activeFolder;

  const activeSubfolders = activeTopFolder?.id
    ? folders
        .filter((folder) => folder.parentId === activeTopFolder.id)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  // "All Recipes": the deduped union of My Recipes + Favorites + Want to Try, in that order.
  // Rendered as a flat grid with no reorder, since no single list's order is authoritative.
  const allSavedResults: Recipe[] = (() => {
    const map = new Map<string, Recipe>();
    const add = (recipe: Recipe) => {
      const key = `${recipe.id}:${Boolean(recipe.isMyRecipe)}`;
      if (!map.has(key)) map.set(key, recipe);
    };
    myRecipes.forEach((recipe) => add({ ...mapCustomRecipeToRecipe(recipe), isMyRecipe: true }));
    savedRecipes.forEach(add);
    wantToTry.forEach(add);
    return Array.from(map.values());
  })();

  // Two or more filters combine as an intersection (AND) — a recipe must belong to every
  // selected set. Reordering doesn't apply here since no single list's order is authoritative.
  const combinedFilterResults: Recipe[] = (() => {
    if (selectedFilterKeys.size < 2) return [];

    const membership = new Map<string, { recipe: Recipe; sets: Set<string> }>();
    const track = (key: string, recipe: Recipe, setKey: string) => {
      const entry = membership.get(key) || { recipe, sets: new Set<string>() };
      entry.sets.add(setKey);
      membership.set(key, entry);
    };

    myRecipes.forEach((recipe) => {
      const mapped = mapCustomRecipeToRecipe(recipe);
      track(`${mapped.id}:true`, mapped, 'myRecipes');
    });
    savedRecipes.forEach((recipe) => {
      track(`${recipe.id}:${Boolean(recipe.isMyRecipe)}`, recipe, 'favorites');
    });
    wantToTry.forEach((recipe) => {
      track(`${recipe.id}:${Boolean(recipe.isMyRecipe)}`, recipe, 'wantToTry');
    });
    folders.forEach((folder) => {
      const folderKey = `folder:${folder.id || folder.name}`;
      folder.resolvedRecipes.forEach((recipe) => {
        track(`${recipe.recipeId}:${Boolean(recipe.isMyRecipe)}`, mapFolderRecipeToRecipe(recipe), folderKey);
      });
    });

    return Array.from(membership.values())
      .filter(({ sets }) => Array.from(selectedFilterKeys).every((key) => sets.has(key)))
      .map(({ recipe }) => recipe)
      .sort((a, b) => a.title.localeCompare(b.title));
  })();

  useEffect(() => {
    if (!resolveInitialSelection) {
      setSelectedFilterKeys(new Set([ALL_KEY]));
      return;
    }
    const initial = resolveInitialSelection();
    if (initial === null) return;
    setSelectedFilterKeys(normalizeFilterKeys(initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the identity is the signal; the resolver reads current storage.
  }, [persistenceIdentity]);

  const toggleFilterKey = (key: string) => {
    setSelectedFilterKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        // Deselecting your last filter used to leave an empty page produced by an
        // ordinary click. Fall back to the All view instead.
        if (next.size === 0) next.add(ALL_KEY);
      } else if (key === ALL_KEY) {
        // All Recipes is standalone — selecting it clears every other tab/folder.
        next.clear();
        next.add(key);
      } else {
        // Any other selection leaves the All view, and keeps at most one core tab and one
        // folder — a new selection replaces the other of its kind.
        next.delete(ALL_KEY);
        Array.from(next)
          .filter((existingKey) => isFolderKey(existingKey) === isFolderKey(key))
          .forEach((existingKey) => next.delete(existingKey));
        next.add(key);
      }

      onSelectionPersist?.(Array.from(next));
      return next;
    });
  };

  return {
    folderSearch,
    setFolderSearch,
    recipeSearch,
    setRecipeSearch,
    folderSort,
    setFolderSort,
    recipeSort,
    setRecipeSort,
    selectedFilterKeys,
    setSelectedFilterKeys,
    toggleFilterKey,
    singleSelectionKey,
    visibleFolders,
    activeFolder,
    activeTopFolder,
    activeSubfolders,
    allSavedResults,
    combinedFilterResults,
  };
}
