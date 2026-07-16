"use client";

import { IconButton, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RecipeCard from '../../../components/RecipeCard/RecipeCard';
import RecipeCardSkeletonGrid from '../../../components/RecipeCardSkeleton/RecipeCardSkeletonGrid';
import SortableRecipeGrid from './SortableRecipeGrid';
import type { CustomRecipe, Recipe } from '../types';
import type { ResolvedFolderRecipe } from '../types';
import type { SavedRecipesSectionProps } from './types';
import { matchesRecipeSearch } from '../../components/recipeFolders/useFolderSearch';
import { mapCustomRecipeToRecipe, mapFolderRecipeToRecipe } from '../utils';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesSection({ viewModel }: SavedRecipesSectionProps) {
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
    reorderMyRecipesList,
    reorderFavoritesList,
    reorderWantToTryList,
    reorderActiveFolderRecipes,
    handleFavoriteToggled,
    handleWantToTryToggled,
    getUserRating,
  } = viewModel;

  const normalizedRecipeSearch = recipeSearch.trim().toLowerCase();

  // Your own rating wins; the community score is the fallback. A 0 from either means unrated —
  // passing it through would draw an empty 5-star row instead of nothing.
  const cardRating = (recipeId: string | number, isMyRecipe?: boolean, communityScore?: number) =>
    getUserRating(recipeId, isMyRecipe) || communityScore || undefined;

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
                {searchResults.map((recipe: typeof searchResults[0]) => {
                  const recipeId = String(recipe.id).trim();

                  return (
                    <RecipeCard
                      key={`${recipeId}-${recipe.source}`}
                      className={appStyles.cardEnter}
                      recipe={{
                        id: recipe.id,
                        title: recipe.title,
                        image: recipe.image,
                      }}
                      href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                      isMyRecipe={Boolean(recipe.isMyRecipe)}
                      showRating
                      ratingEditable
                      ratingRecipeId={recipeId}
                      userRating={cardRating(recipeId, recipe.isMyRecipe, recipe.spoonacularScore)}
                      cookTime={recipe.readyInMinutes}
                      onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                      onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                    />
                  );
                })}
              </div>
            )}
          </>
        ) : selectedFilterKeys.size === 0 ? (
          <div className={appStyles.emptyState}>Select at least one filter above to see your recipes.</div>
        ) : selectedFilterKeys.size >= 2 ? (
          <>
            {combinedFilterResults.length === 0 ? (
              <div className={appStyles.emptyState}>No recipes match all the selected filters.</div>
            ) : (
              <div className={appStyles.cardsGrid}>
                {combinedFilterResults.map((recipe) => (
                  <RecipeCard
                    key={`${recipe.id}-${recipe.isMyRecipe ? 'mine' : 'ext'}`}
                    className={appStyles.cardEnter}
                    recipe={{
                      id: recipe.id,
                      title: recipe.title,
                      image: recipe.image,
                    }}
                    href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                    isMyRecipe={Boolean(recipe.isMyRecipe)}
                    showRating
                    ratingEditable
                    userRating={cardRating(recipe.id, recipe.isMyRecipe, recipe.spoonacularScore)}
                    cookTime={recipe.readyInMinutes}
                    onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                    onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                  />
                ))}
              </div>
            )}
          </>
        ) : singleSelectionKey === 'all' ? (
          allSavedResults.length === 0 ? (
            <div className={appStyles.emptyState}>You haven&apos;t saved any recipes yet.</div>
          ) : (
            <div className={appStyles.cardsGrid}>
              {allSavedResults.map((recipe) => (
                <RecipeCard
                  key={`${recipe.id}-${recipe.isMyRecipe ? 'mine' : 'ext'}`}
                  className={appStyles.cardEnter}
                  recipe={{
                    id: recipe.id,
                    title: recipe.title,
                    image: recipe.image,
                  }}
                  href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                  isMyRecipe={Boolean(recipe.isMyRecipe)}
                  showRating
                  ratingEditable
                  userRating={cardRating(recipe.id, recipe.isMyRecipe, recipe.spoonacularScore)}
                  cookTime={recipe.readyInMinutes}
                  onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                  onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                />
              ))}
            </div>
          )
        ) : singleSelectionKey === 'myRecipes' ? (
          <>
            <SortableRecipeGrid
              items={myRecipes}
              reorderEnabled={myRecipes.length > 1}
              onReorder={reorderMyRecipesList}
              getKey={(recipe) => String(recipe.recipeId || recipe.id)}
              renderCard={(recipe: CustomRecipe) => (
                <RecipeCard
                  recipe={{
                    id: recipe.recipeId || recipe.id || '',
                    title: recipe.name,
                    image: recipe.imageUrl,
                  }}
                  href={`/myRecipe/${recipe.recipeId || recipe.id}`}
                  isMyRecipe={true}
                  showRating
                  ratingEditable
                  ratingRecipeId={String(recipe.recipeId || recipe.id)}
                  userRating={cardRating(recipe.recipeId || recipe.id || '', true)}
                  cookTime={recipe.cookTime ?? 0}
                  onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, mapCustomRecipeToRecipe(recipe))}
                  onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, mapCustomRecipeToRecipe(recipe))}
                />
              )}
            />
          </>
        ) : singleSelectionKey === 'favorites' ? (
          <>
            <SortableRecipeGrid
              items={savedRecipes}
              reorderEnabled={savedRecipes.length > 1}
              onReorder={reorderFavoritesList}
              getKey={(recipe) => String(recipe.docId || recipe.id)}
              renderCard={(recipe: Recipe) => (
                <RecipeCard
                  recipe={{
                    id: recipe.id,
                    title: recipe.title,
                    image: recipe.image,
                  }}
                  href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                  isMyRecipe={Boolean(recipe.isMyRecipe)}
                  showRating
                  ratingEditable
                  userRating={cardRating(recipe.id, recipe.isMyRecipe, recipe.spoonacularScore)}
                  cookTime={recipe.readyInMinutes}
                  onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                  onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                />
              )}
            />
          </>
        ) : singleSelectionKey === 'wantToTry' ? (
          <>
            <SortableRecipeGrid
              items={wantToTry}
              reorderEnabled={wantToTry.length > 1}
              onReorder={reorderWantToTryList}
              getKey={(recipe) => String(recipe.docId || recipe.id)}
              renderCard={(recipe: Recipe) => (
                <RecipeCard
                  recipe={{
                    id: recipe.id,
                    title: recipe.title,
                    image: recipe.image,
                  }}
                  href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                  isMyRecipe={Boolean(recipe.isMyRecipe)}
                  showRating
                  ratingEditable
                  userRating={cardRating(recipe.id, recipe.isMyRecipe, recipe.spoonacularScore)}
                  cookTime={recipe.readyInMinutes}
                  onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                  onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                />
              )}
            />
          </>
        ) : activeFolder ? (
          <>
            {filteredFolderRecipes.length === 0 ? (
              <div className={appStyles.emptyState}>
                {normalizedRecipeSearch ? 'No recipes match your search.' : 'No recipes in this folder.'}
              </div>
            ) : (
              <SortableRecipeGrid
                items={filteredFolderRecipes}
                reorderEnabled={!normalizedRecipeSearch && filteredFolderRecipes.length > 1}
                onReorder={reorderActiveFolderRecipes}
                getKey={(recipe) => `${recipe.recipeId}-${recipe.isMyRecipe ? 'mine' : 'ext'}`}
                renderCard={(recipe: ResolvedFolderRecipe) => (
                  <RecipeCard
                    recipe={{
                      id: recipe.recipeId,
                      title: recipe.title,
                      image: recipe.image,
                    }}
                    href={recipe.isMyRecipe ? `/myRecipe/${recipe.recipeId}` : `/recipe/${recipe.recipeId}`}
                    isMyRecipe={recipe.isMyRecipe}
                    showRating
                    ratingEditable
                    ratingRecipeId={recipe.recipeId}
                    userRating={cardRating(recipe.recipeId, recipe.isMyRecipe, recipe.spoonacularScore)}
                    cookTime={recipe.readyInMinutes}
                    onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, mapFolderRecipeToRecipe(recipe))}
                    onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, mapFolderRecipeToRecipe(recipe))}
                    actions={
                      <Tooltip title="Remove from folder" arrow>
                        <span>
                          <IconButton
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              viewModel.handleRemoveFolderRecipe(activeFolder, recipe);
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
                    }
                    unoptimizedImage={recipe.isMyRecipe}
                  />
                )}
              />
            )}
          </>
        ) : (
          <div className={appStyles.emptyState}>Select a section to view recipes.</div>
        )}
      </div>
    </section>
  );
}