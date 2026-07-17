"use client";

import type { ReactNode } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RecipeCard from '../../../components/RecipeCard/RecipeCard';
import RecipeCardSkeletonGrid from '../../../components/RecipeCardSkeleton/RecipeCardSkeletonGrid';
import SortableRecipeGrid from '../../savedRecipes/components/SortableRecipeGrid';
import type { CustomRecipe, Recipe, ResolvedFolderRecipe } from '../../savedRecipes/types';
import type { RecipeBrowserSectionProps } from './types';
import { matchesRecipeSearch } from '../recipeFolders/useFolderSearch';
import { mapCustomRecipeToRecipe, mapFolderRecipeToRecipe } from '../../savedRecipes/utils';
import appStyles from '../../styles.module.scss';

interface CardConfig {
  keyStr: string;
  id: string | number;
  title: string;
  image?: string;
  isMyRecipe: boolean;
  cookTime?: number;
  spoonacularScore?: number;
  ratingRecipeId?: string;
  // Passed to the save-action callbacks so they can add/remove this exact recipe.
  favSnapshot?: Recipe;
  actions?: ReactNode;
  className?: string;
  unoptimizedImage?: boolean;
}

export default function RecipeBrowserSection({
  viewModel,
  onSelectRecipe,
  enableReorder = false,
  showSaveActions = false,
  showRemoveFromFolder = false,
}: RecipeBrowserSectionProps) {
  const {
    loading,
    singleSelectionKey,
    activeFolder,
    myRecipes,
    savedRecipes,
    wantToTry,
    selectedFilterKeys,
    combinedFilterResults,
    allSavedResults,
    removingFolderRecipeKey,
    recipeSearch,
    getUserRating,
  } = viewModel;

  const selectMode = Boolean(onSelectRecipe);
  const reorderOn = enableReorder && !selectMode;
  const normalizedRecipeSearch = recipeSearch.trim().toLowerCase();

  // Your own rating wins; the community score is the fallback. A 0 from either means unrated —
  // passing it through would draw an empty 5-star row instead of nothing.
  const cardRating = (recipeId: string | number, isMyRecipe?: boolean, communityScore?: number) =>
    getUserRating?.(recipeId, isMyRecipe) || communityScore || undefined;

  // One card definition for both modes: select-buttons in the picker, navigating rating cards
  // on Saved Recipes. Every branch below funnels through here so the two never drift.
  const renderCard = (config: CardConfig) => {
    if (selectMode) {
      return (
        <RecipeCard
          key={config.keyStr}
          className={config.className}
          recipe={{ id: config.id, title: config.title, image: config.image }}
          onClick={() =>
            onSelectRecipe?.({
              id: String(config.id),
              title: config.title,
              image: config.image || '',
              isMyRecipe: config.isMyRecipe,
            })
          }
          compact
        />
      );
    }

    return (
      <RecipeCard
        key={config.keyStr}
        className={config.className}
        recipe={{ id: config.id, title: config.title, image: config.image }}
        href={config.isMyRecipe ? `/myRecipe/${config.id}` : `/recipe/${config.id}`}
        isMyRecipe={config.isMyRecipe}
        showRating
        ratingEditable
        ratingRecipeId={config.ratingRecipeId}
        userRating={cardRating(config.ratingRecipeId ?? config.id, config.isMyRecipe, config.spoonacularScore)}
        cookTime={config.cookTime}
        onFavoriteChange={
          showSaveActions && config.favSnapshot
            ? (id, val) => viewModel.handleFavoriteToggled?.(id, val, config.favSnapshot)
            : undefined
        }
        onWantToTryChange={
          showSaveActions && config.favSnapshot
            ? (id, val) => viewModel.handleWantToTryToggled?.(id, val, config.favSnapshot)
            : undefined
        }
        onFolderChange={
          showSaveActions
            ? (folderId, id, isMyRecipe, added) =>
                viewModel.handleFolderToggled?.(folderId, id, isMyRecipe, added, config.favSnapshot)
            : undefined
        }
        actions={config.actions}
        unoptimizedImage={config.unoptimizedImage}
      />
    );
  };

  // Reorderable grid on Saved Recipes; a plain grid in the picker (no authoritative order to
  // apply to a one-off pick). Same card tree either way.
  function renderGrid<I>(
    items: I[],
    getKey: (item: I) => string,
    render: (item: I) => ReactNode,
    reorder?: { enabled: boolean; onReorder?: (next: I[]) => void }
  ) {
    if (reorderOn && reorder?.onReorder) {
      return (
        <SortableRecipeGrid
          items={items}
          reorderEnabled={reorder.enabled}
          onReorder={reorder.onReorder}
          getKey={getKey}
          renderCard={render}
        />
      );
    }
    return <div className={appStyles.cardsGrid}>{items.map((item) => render(item))}</div>;
  }

  const filteredFolderRecipes = activeFolder
    ? activeFolder.resolvedRecipes.filter((recipe) => matchesRecipeSearch(recipeSearch, recipe.title, recipe.ingredients))
    : [];

  // Combine all recipes for global search
  const allRecipes: Array<Recipe & { source: 'myRecipe' | 'favorite' | 'wantToTry' }> = [
    ...myRecipes.map((recipe) => ({
      ...mapCustomRecipeToRecipe(recipe),
      source: 'myRecipe' as const,
    })),
    ...savedRecipes.map((recipe) => ({
      ...recipe,
      source: 'favorite' as const,
    })),
    ...wantToTry.map((recipe) => ({
      ...recipe,
      source: 'wantToTry' as const,
    })),
  ];

  const searchResults = normalizedRecipeSearch
    ? allRecipes.filter((recipe) => matchesRecipeSearch(recipeSearch, recipe.title, recipe.ingredients))
    : [];

  const renderFolderActions = (recipe: ResolvedFolderRecipe) => {
    if (!showRemoveFromFolder || selectMode || !activeFolder) return undefined;
    return (
      <Tooltip title="Remove from folder" arrow>
        <span>
          <IconButton
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              viewModel.handleRemoveFolderRecipe?.(activeFolder, recipe);
            }}
            disabled={
              removingFolderRecipeKey ===
              `${activeFolder.id}:${recipe.recipeId}:${recipe.isMyRecipe ? 'mine' : 'ext'}`
            }
            size="small"
          >
            <DeleteOutlineIcon style={{ color: 'var(--danger)' }} />
          </IconButton>
        </span>
      </Tooltip>
    );
  };

  return (
    <section className={appStyles.sectionContent}>
      <div className={appStyles.sectionSwitchContent}>
        {loading ? (
          <RecipeCardSkeletonGrid />
        ) : normalizedRecipeSearch ? (
          <>
            <h2 className={appStyles.sectionTitle}>Search Results</h2>
            {searchResults.length === 0 ? (
              <div className={appStyles.emptyState}>No recipes match your search.</div>
            ) : (
              <div className={appStyles.cardsGrid}>
                {searchResults.map((recipe) => {
                  const recipeId = String(recipe.id).trim();
                  return renderCard({
                    keyStr: `${recipeId}-${recipe.source}`,
                    id: recipe.id,
                    title: recipe.title,
                    image: recipe.image,
                    isMyRecipe: Boolean(recipe.isMyRecipe),
                    cookTime: recipe.readyInMinutes,
                    spoonacularScore: recipe.spoonacularScore,
                    ratingRecipeId: recipeId,
                    favSnapshot: recipe,
                    className: appStyles.cardEnter,
                  });
                })}
              </div>
            )}
          </>
        ) : selectedFilterKeys.size === 0 ? (
          <div className={appStyles.emptyState}>Select at least one filter above to see your recipes.</div>
        ) : selectedFilterKeys.size >= 2 ? (
          combinedFilterResults.length === 0 ? (
            <div className={appStyles.emptyState}>No recipes match all the selected filters.</div>
          ) : (
            <div className={appStyles.cardsGrid}>
              {combinedFilterResults.map((recipe) =>
                renderCard({
                  keyStr: `${recipe.id}-${recipe.isMyRecipe ? 'mine' : 'ext'}`,
                  id: recipe.id,
                  title: recipe.title,
                  image: recipe.image,
                  isMyRecipe: Boolean(recipe.isMyRecipe),
                  cookTime: recipe.readyInMinutes,
                  spoonacularScore: recipe.spoonacularScore,
                  favSnapshot: recipe,
                  className: appStyles.cardEnter,
                })
              )}
            </div>
          )
        ) : singleSelectionKey === 'all' ? (
          allSavedResults.length === 0 ? (
            <div className={appStyles.emptyState}>You haven&apos;t saved any recipes yet.</div>
          ) : (
            <div className={appStyles.cardsGrid}>
              {allSavedResults.map((recipe) =>
                renderCard({
                  keyStr: `${recipe.id}-${recipe.isMyRecipe ? 'mine' : 'ext'}`,
                  id: recipe.id,
                  title: recipe.title,
                  image: recipe.image,
                  isMyRecipe: Boolean(recipe.isMyRecipe),
                  cookTime: recipe.readyInMinutes,
                  spoonacularScore: recipe.spoonacularScore,
                  favSnapshot: recipe,
                  className: appStyles.cardEnter,
                })
              )}
            </div>
          )
        ) : singleSelectionKey === 'myRecipes' ? (
          renderGrid(
            myRecipes,
            (recipe) => String(recipe.recipeId || recipe.id),
            (recipe: CustomRecipe) =>
              renderCard({
                keyStr: String(recipe.recipeId || recipe.id),
                id: recipe.recipeId || recipe.id || '',
                title: recipe.name,
                image: recipe.imageUrl,
                isMyRecipe: true,
                cookTime: recipe.cookTime ?? 0,
                ratingRecipeId: String(recipe.recipeId || recipe.id),
                favSnapshot: mapCustomRecipeToRecipe(recipe),
              }),
            { enabled: myRecipes.length > 1, onReorder: viewModel.reorderMyRecipesList }
          )
        ) : singleSelectionKey === 'favorites' ? (
          renderGrid(
            savedRecipes,
            (recipe) => String(recipe.docId || recipe.id),
            (recipe: Recipe) =>
              renderCard({
                keyStr: String(recipe.docId || recipe.id),
                id: recipe.id,
                title: recipe.title,
                image: recipe.image,
                isMyRecipe: Boolean(recipe.isMyRecipe),
                cookTime: recipe.readyInMinutes,
                spoonacularScore: recipe.spoonacularScore,
                favSnapshot: recipe,
              }),
            { enabled: savedRecipes.length > 1, onReorder: viewModel.reorderFavoritesList }
          )
        ) : singleSelectionKey === 'wantToTry' ? (
          renderGrid(
            wantToTry,
            (recipe) => String(recipe.docId || recipe.id),
            (recipe: Recipe) =>
              renderCard({
                keyStr: String(recipe.docId || recipe.id),
                id: recipe.id,
                title: recipe.title,
                image: recipe.image,
                isMyRecipe: Boolean(recipe.isMyRecipe),
                cookTime: recipe.readyInMinutes,
                spoonacularScore: recipe.spoonacularScore,
                favSnapshot: recipe,
              }),
            { enabled: wantToTry.length > 1, onReorder: viewModel.reorderWantToTryList }
          )
        ) : activeFolder ? (
          filteredFolderRecipes.length === 0 ? (
            <div className={appStyles.emptyState}>
              {normalizedRecipeSearch ? 'No recipes match your search.' : 'No recipes in this folder.'}
            </div>
          ) : (
            renderGrid(
              filteredFolderRecipes,
              (recipe) => `${recipe.recipeId}-${recipe.isMyRecipe ? 'mine' : 'ext'}`,
              (recipe: ResolvedFolderRecipe) =>
                renderCard({
                  keyStr: `${recipe.recipeId}-${recipe.isMyRecipe ? 'mine' : 'ext'}`,
                  id: recipe.recipeId,
                  title: recipe.title,
                  image: recipe.image,
                  isMyRecipe: recipe.isMyRecipe,
                  cookTime: recipe.readyInMinutes,
                  spoonacularScore: recipe.spoonacularScore,
                  ratingRecipeId: recipe.recipeId,
                  favSnapshot: mapFolderRecipeToRecipe(recipe),
                  actions: renderFolderActions(recipe),
                  unoptimizedImage: recipe.isMyRecipe,
                }),
              {
                enabled: !normalizedRecipeSearch && filteredFolderRecipes.length > 1,
                onReorder: viewModel.reorderActiveFolderRecipes,
              }
            )
          )
        ) : (
          <div className={appStyles.emptyState}>Select a section to view recipes.</div>
        )}
      </div>
    </section>
  );
}
