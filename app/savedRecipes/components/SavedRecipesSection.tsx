"use client";

import Image from 'next/image';
import { IconButton, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RecipeCard from '../../../components/RecipeCard/RecipeCard';
import RecipeSaveActions from '../../../components/RecipeRating/RecipeSaveActions';
import SortableRecipeGrid from './SortableRecipeGrid';
import type { CustomRecipe, Recipe } from '../types';
import type { ResolvedFolderRecipe } from '../types';
import type { SavedRecipesSectionProps } from './types';
import { matchesRecipeSearch } from '../../components/recipeFolders/useFolderSearch';
import { mapCustomRecipeToRecipe } from '../utils';
import styles from '../styles.module.scss';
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
    removingFolderRecipeKey,
    recipeSearch,
    reorderMyRecipesList,
    reorderFavoritesList,
    reorderWantToTryList,
    reorderActiveFolderRecipes,
    handleFavoriteToggled,
    handleWantToTryToggled,
  } = viewModel;

  const normalizedRecipeSearch = recipeSearch.trim().toLowerCase();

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
          <div className={appStyles.loading}>
            <Image src="/loading.gif" alt="Loading..." width={360} height={220} unoptimized />
            <span className="text-2xl font-bold">Getting your order ready...</span>
          </div>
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
                      actions={
                        <RecipeSaveActions
                          recipeId={recipeId}
                          isMyRecipe={Boolean(recipe.isMyRecipe)}
                          onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                          onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                        />
                      }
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
                    actions={
                      <RecipeSaveActions
                        recipeId={recipe.id}
                        isMyRecipe={Boolean(recipe.isMyRecipe)}
                        onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                        onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                      />
                    }
                  />
                ))}
              </div>
            )}
          </>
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
                  actions={
                    <RecipeSaveActions
                      recipeId={String(recipe.recipeId || recipe.id)}
                      isMyRecipe={true}
                      onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, mapCustomRecipeToRecipe(recipe))}
                      onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, mapCustomRecipeToRecipe(recipe))}
                    />
                  }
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
                  actions={
                    <RecipeSaveActions
                      recipeId={recipe.id}
                      isMyRecipe={Boolean(recipe.isMyRecipe)}
                      onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                      onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                    />
                  }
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
                  actions={
                    <RecipeSaveActions
                      recipeId={recipe.id}
                      isMyRecipe={Boolean(recipe.isMyRecipe)}
                      onFavoriteChange={(id, val) => handleFavoriteToggled(id, val, recipe)}
                      onWantToTryChange={(id, val) => handleWantToTryToggled(id, val, recipe)}
                    />
                  }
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
                    actions={
                      <div className={styles.folderRecipeActions}>
                        <Tooltip title="Remove from folder" arrow>
                          <span>
                            <IconButton
                              onClick={(e) => {
                                e.preventDefault();
                                viewModel.handleRemoveFolderRecipe(activeFolder, recipe);
                              }}
                              disabled={
                                removingFolderRecipeKey ===
                                `${activeFolder.id}:${recipe.recipeId}:${recipe.isMyRecipe ? 'mine' : 'ext'}`
                              }
                              size="small"
                            >
                              <DeleteOutlineIcon style={{ color: '#9f1239' }} />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </div>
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