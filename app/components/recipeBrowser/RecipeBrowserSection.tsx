"use client";

import type { ReactNode } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RecipeCard from '../../../components/RecipeCard/RecipeCard';
import RecipeCardSkeletonGrid from '../../../components/RecipeCardSkeleton/RecipeCardSkeletonGrid';
import SortableRecipeGrid from '../../savedRecipes/components/SortableRecipeGrid';
import type { CustomRecipe, Recipe, ResolvedFolderRecipe } from '../../savedRecipes/types';
import type { RecipeBrowserSectionProps } from './types';
import type { BrowserCard, BrowserViewKind } from './resolveVisibleRecipes';
import { resolveVisibleRecipes } from './resolveVisibleRecipes';
import appStyles from '../../styles.module.scss';

const EMPTY_COPY: Record<BrowserViewKind, string> = {
  all: "You haven't saved any recipes yet.",
  myRecipes: "You haven't added any recipes of your own yet.",
  favorites: "You haven't favourited any recipes yet.",
  wantToTry: 'Nothing on your want to try list yet.',
  folder: 'No recipes in this folder.',
  combined: 'No recipes match all the selected filters.',
  none: 'Select a filter to see your recipes.',
};

export default function RecipeBrowserSection({
  viewModel,
  onSelectRecipe,
  enableReorder = false,
  showRemoveFromFolder = false,
}: RecipeBrowserSectionProps) {
  const { loading, activeFolder, removingFolderRecipeKey, recipeSearch, getUserRating } = viewModel;

  const selectMode = Boolean(onSelectRecipe);
  const view = resolveVisibleRecipes({
    singleSelectionKey: viewModel.singleSelectionKey,
    selectedFilterKeys: viewModel.selectedFilterKeys,
    myRecipes: viewModel.myRecipes,
    savedRecipes: viewModel.savedRecipes,
    wantToTry: viewModel.wantToTry,
    activeFolder,
    allSavedResults: viewModel.allSavedResults,
    combinedFilterResults: viewModel.combinedFilterResults,
    recipeSearch,
    recipeSort: viewModel.recipeSort,
    getUserRating,
  });

  // Your own rating wins; the community score is the fallback. A 0 from either means unrated —
  // passing it through would draw an empty 5-star row instead of nothing.
  const cardRating = (card: BrowserCard) =>
    getUserRating?.(card.ratingRecipeId ?? card.id, card.isMyRecipe) || card.spoonacularScore || undefined;

  const renderFolderActions = (card: BrowserCard): ReactNode => {
    if (!showRemoveFromFolder || selectMode || !activeFolder || !card.folderRecipe) return undefined;
    const recipe = card.folderRecipe;
    return (
      <Tooltip title="Remove from folder" arrow>
        <span>
          <IconButton
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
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

  // One card definition for both modes: select-buttons in the picker, navigating rating cards
  // on Saved Recipes. Every view funnels through here so the two never drift.
  const renderCard = (card: BrowserCard) => {
    if (selectMode) {
      return (
        <RecipeCard
          key={card.key}
          className={appStyles.cardEnter}
          recipe={{ id: card.id, title: card.title, image: card.image }}
          onClick={() =>
            onSelectRecipe?.({
              id: String(card.id),
              title: card.title,
              image: card.image || '',
              isMyRecipe: card.isMyRecipe,
            })
          }
          compact
        />
      );
    }

    return (
      <RecipeCard
        key={card.key}
        className={appStyles.cardEnter}
        recipe={{ id: card.id, title: card.title, image: card.image }}
        href={card.isMyRecipe ? `/myRecipe/${card.id}` : `/recipe/${card.id}`}
        isMyRecipe={card.isMyRecipe}
        showRating
        ratingEditable
        ratingRecipeId={card.ratingRecipeId}
        userRating={cardRating(card)}
        cookTime={card.cookTime}
        actions={renderFolderActions(card)}
        unoptimizedImage={card.unoptimizedImage}
      />
    );
  };

  // Dragging writes whichever single list the view is showing, so each reorderable view maps
  // its cards back to the source objects its persist fn expects.
  const reorderFor = (): ((cards: BrowserCard[]) => void) | null => {
    if (!enableReorder || selectMode || !view.reorderable) return null;

    if (view.kind === 'myRecipes' && viewModel.reorderMyRecipesList) {
      const byId = new Map(viewModel.myRecipes.map((r) => [String(r.recipeId || r.id || ''), r]));
      return (cards) => {
        const ordered = cards.map((card) => byId.get(String(card.id))).filter(Boolean) as CustomRecipe[];
        if (ordered.length === cards.length) viewModel.reorderMyRecipesList?.(ordered);
      };
    }

    if (view.kind === 'folder' && viewModel.reorderActiveFolderRecipes) {
      return (cards) => {
        const ordered = cards.map((card) => card.folderRecipe).filter(Boolean) as ResolvedFolderRecipe[];
        if (ordered.length === cards.length) viewModel.reorderActiveFolderRecipes?.(ordered);
      };
    }

    const isFavorites = view.kind === 'favorites';
    const persist = isFavorites ? viewModel.reorderFavoritesList : viewModel.reorderWantToTryList;
    if ((view.kind === 'favorites' || view.kind === 'wantToTry') && persist) {
      const source = isFavorites ? viewModel.savedRecipes : viewModel.wantToTry;
      const byKey = new Map(source.map((r) => [String(r.docId || r.id), r]));
      return (cards) => {
        const ordered = cards.map((card) => byKey.get(card.key)).filter(Boolean) as Recipe[];
        if (ordered.length === cards.length) persist(ordered);
      };
    }

    return null;
  };

  const onReorder = reorderFor();

  return (
    <section className={appStyles.sectionContent}>
      <div className={appStyles.sectionSwitchContent}>
        {loading ? (
          <RecipeCardSkeletonGrid />
        ) : view.cards.length === 0 ? (
          <div className={appStyles.emptyState}>
            {recipeSearch.trim() ? 'No recipes match your search.' : EMPTY_COPY[view.kind]}
          </div>
        ) : onReorder ? (
          <SortableRecipeGrid
            items={view.cards}
            reorderEnabled
            onReorder={onReorder}
            getKey={(card) => card.key}
            renderCard={renderCard}
          />
        ) : (
          <div className={appStyles.cardsGrid}>{view.cards.map(renderCard)}</div>
        )}
      </div>
    </section>
  );
}
