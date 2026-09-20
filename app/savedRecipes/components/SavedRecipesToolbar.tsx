"use client";

import Link from 'next/link';
import { Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import TuneIcon from '@mui/icons-material/Tune';
import Dropdown from '../../../components/Dropdown/Dropdown';
import { ALL_KEY } from '../../components/recipeBrowser/useRecipeBrowser';
import { resolveVisibleRecipes, type RecipeSortOption } from '../../components/recipeBrowser/resolveVisibleRecipes';
import type { SavedRecipesHookResult } from '../hooks/types';
import styles from '../styles.module.scss';

const SORT_OPTIONS = [
  { value: 'shuffle', label: 'Shuffle' },
  { value: 'custom', label: 'My order' },
  { value: 'az', label: 'A – Z' },
  { value: 'time', label: 'Quickest first' },
  { value: 'rating', label: 'Highest rated' },
];

const COLLECTION_LABELS: Record<string, string> = {
  [ALL_KEY]: 'All Recipes',
  myRecipes: 'My Recipes',
  favorites: 'Favorites',
  wantToTry: 'Want to Try',
};

interface SavedRecipesToolbarProps {
  viewModel: SavedRecipesHookResult;
  onOpenRail: () => void;
}

export default function SavedRecipesToolbar({ viewModel, onOpenRail }: SavedRecipesToolbarProps) {
  const { selectedFilterKeys, activeFolder, recipeSearch } = viewModel;

  // The same resolution the grid renders, so this count can't disagree with what's below it.
  const view = resolveVisibleRecipes({
    singleSelectionKey: viewModel.singleSelectionKey,
    selectedFilterKeys,
    myRecipes: viewModel.myRecipes,
    savedRecipes: viewModel.savedRecipes,
    wantToTry: viewModel.wantToTry,
    activeFolder,
    allSavedResults: viewModel.allSavedResults,
    combinedFilterResults: viewModel.combinedFilterResults,
    recipeSearch,
    recipeSort: viewModel.recipeSort,
    getUserRating: viewModel.getUserRating,
  });

  const collectionKey = Array.from(selectedFilterKeys).find((key) => !key.startsWith('folder:')) || null;
  const collectionLabel = collectionKey ? COLLECTION_LABELS[collectionKey] : null;
  const title = activeFolder?.name || collectionLabel || 'Saved Recipes';

  const addRecipeHref = activeFolder?.id
    ? `/addRecipe?folderId=${encodeURIComponent(activeFolder.id)}`
    : '/addRecipe';

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (collectionKey && collectionKey !== ALL_KEY && collectionLabel) {
    chips.push({
      key: collectionKey,
      label: collectionLabel,
      onRemove: () => viewModel.toggleFilterKey(collectionKey),
    });
  }
  if (activeFolder) {
    chips.push({
      key: `folder:${activeFolder.id || activeFolder.name}`,
      label: activeFolder.name,
      onRemove: () => viewModel.toggleFilterKey(`folder:${activeFolder.id || activeFolder.name}`),
    });
  }
  if (recipeSearch.trim()) {
    chips.push({
      key: 'search',
      label: `“${recipeSearch.trim()}”`,
      onRemove: () => viewModel.setRecipeSearch(''),
    });
  }

  const clearAll = () => {
    viewModel.setSelectedFilterKeys(new Set([ALL_KEY]));
    viewModel.setRecipeSearch('');
  };

  return (
    <div className={styles.toolbar}>
      <div className={styles.toolbarTop}>
        <button type="button" className={styles.railToggle} onClick={onOpenRail}>
          <TuneIcon fontSize="small" />
          Browse
        </button>

        <h2 className={styles.toolbarTitle}>{title}</h2>
        <span className={styles.toolbarCount}>
          {view.cards.length} {view.cards.length === 1 ? 'recipe' : 'recipes'}
        </span>

        <div className={styles.toolbarControls}>
          <Dropdown
            value={viewModel.recipeSort}
            onChange={(value) => viewModel.setRecipeSort(value as RecipeSortOption)}
            options={SORT_OPTIONS}
            ariaLabel="Sort recipes"
            className={styles.toolbarSort}
            compact
          />

          <Link href={addRecipeHref} className={styles.toolbarAddRecipe}>
            <AddIcon fontSize="small" />
            Add Recipe
          </Link>
        </div>
      </div>

      {/* Two filters combine as AND, which nothing on screen used to say. */}
      <div className={styles.filterBar}>
        {chips.length === 0 ? (
          <span className={styles.filterBarLabel}>Showing everything you&apos;ve saved</span>
        ) : (
          <>
            <span className={styles.filterBarLabel}>Filtered by</span>
            {chips.map((chip, index) => (
              <span key={chip.key} className={styles.filterChipWrap}>
                {index > 0 && <span className={styles.filterJoiner}>and</span>}
                <span className={`${styles.filterChip} ${chip.key === 'search' ? styles.filterChipSearch : ''}`}>
                  {chip.label}
                  <button type="button" onClick={chip.onRemove} aria-label={`Remove ${chip.label} filter`}>
                    <CloseIcon fontSize="inherit" />
                  </button>
                </span>
              </span>
            ))}
            <button type="button" className={styles.filterClearAll} onClick={clearAll}>
              Clear all
            </button>
          </>
        )}
      </div>
    </div>
  );
}
