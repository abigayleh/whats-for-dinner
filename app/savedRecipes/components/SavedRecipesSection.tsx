"use client";

import Image from 'next/image';
import Link from 'next/link';
import { IconButton, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RecipeCard from '../../../components/RecipeCard/RecipeCard';
import type { CustomRecipe, Recipe } from '../types';
import type { SavedRecipesSectionProps } from './types';
import { matchesRecipeSearch } from '../../components/recipeFolders/useFolderSearch';
import styles from '../styles.module.scss';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesSection({ viewModel }: SavedRecipesSectionProps) {
  const {
    loading,
    activeSection,
    activeFolder,
    myRecipes,
    savedRecipes,
    wantToTry,
    removingFolderRecipeKey,
    recipeSearch,
  } = viewModel;

  const normalizedRecipeSearch = recipeSearch.trim().toLowerCase();

  const filteredFolderRecipes = activeFolder
    ? activeFolder.resolvedRecipes.filter((recipe) => matchesRecipeSearch(recipeSearch, recipe.title, recipe.ingredients))
    : [];

  // Combine all recipes for global search
  const allRecipes: Array<Recipe & { source: 'myRecipe' | 'favorite' | 'wantToTry' }> = [
    ...myRecipes.map((recipe) => ({
      id: String(recipe.recipeId || recipe.id || ''),
      title: recipe.name,
      image: recipe.imageUrl || '',
      spoonacularScore: 0,
      readyInMinutes: 0,
      isMyRecipe: true,
      ingredients: (recipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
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
      <div key={String(activeSection)} className={appStyles.sectionSwitchContent}>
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
                      recipe={{
                        id: recipe.id,
                        title: recipe.title,
                        image: recipe.image,
                      }}
                      href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                      showRating
                      userRating={recipe.spoonacularScore}
                      cookTime={recipe.readyInMinutes}
                      isMyRecipe={Boolean(recipe.isMyRecipe)}
                    />
                  );
                })}
              </div>
            )}
          </>
        ) : activeSection === 'myRecipes' ? (
          <>
            <div className={styles.folderSummaryRow}>
              <h2 className={appStyles.sectionTitle}>My Recipes</h2>
              <Link href="/addRecipe" className={styles.addRecipeButton}>
                Add Recipe
              </Link>
            </div>
            <div className={appStyles.cardsGrid}>
              {myRecipes.map((recipe: CustomRecipe) => {
                return (
                  <RecipeCard
                    key={recipe.recipeId || recipe.id}
                    recipe={{
                      id: recipe.recipeId || recipe.id || '',
                      title: recipe.name,
                      image: recipe.imageUrl,
                    }}
                    href={`/myRecipe/${recipe.recipeId || recipe.id}`}
                    showRating
                    userRating={0}
                    cookTime={0}
                    isMyRecipe={true}
                  />
                );
              })}
            </div>
          </>
        ) : activeSection === 'favorites' ? (
          <>
            <h2 className={appStyles.sectionTitle}>Favorites</h2>
            <div className={appStyles.cardsGrid}>
              {savedRecipes.map((recipe: Recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={{
                    id: recipe.id,
                    title: recipe.title,
                    image: recipe.image,
                  }}
                  href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                  showRating
                  userRating={recipe.spoonacularScore}
                  cookTime={recipe.readyInMinutes}
                  isMyRecipe={Boolean(recipe.isMyRecipe)}
                />
              ))}
            </div>
          </>
        ) : activeSection === 'wantToTry' ? (
          <>
            <h2 className={appStyles.sectionTitle}>Want to Try</h2>
            <div className={appStyles.cardsGrid}>
              {wantToTry.map((recipe: Recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={{
                    id: recipe.id,
                    title: recipe.title,
                    image: recipe.image,
                  }}
                  href={recipe.isMyRecipe ? `/myRecipe/${recipe.id}` : `/recipe/${recipe.id}`}
                  showRating
                  userRating={recipe.spoonacularScore}
                  cookTime={recipe.readyInMinutes}
                  isMyRecipe={Boolean(recipe.isMyRecipe)}
                />
              ))}
            </div>
          </>
        ) : activeFolder ? (
          <>
            <div className={styles.folderSummaryRow}>
              <h2 className={appStyles.sectionTitle}>{activeFolder.name}</h2>
              <div className={styles.folderActions}>
                <Link
                  href={activeFolder.id ? `/addRecipe?folderId=${encodeURIComponent(activeFolder.id)}` : '/addRecipe'}
                  className={styles.folderButton}
                >
                  Add Recipe
                </Link>
                <button
                  type="button"
                  className={styles.folderButton}
                  onClick={() => viewModel.openFolderEditModal(activeFolder)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={styles.folderDeleteButton}
                  onClick={() => viewModel.openFolderDeleteModal(activeFolder)}
                >
                  Delete
                </button>
              </div>
            </div>

            {filteredFolderRecipes.length === 0 ? (
              <div className={appStyles.emptyState}>
                {normalizedRecipeSearch ? 'No recipes match your search.' : 'No recipes in this folder.'}
              </div>
            ) : (
              <div className={appStyles.cardsGrid}>
                {filteredFolderRecipes.map((recipe) => (
                  <RecipeCard
                    key={`${activeFolder.id || activeFolder.name}-${recipe.recipeId}-${recipe.isMyRecipe ? 'mine' : 'ext'}`}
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
                ))}
              </div>
            )}
          </>
        ) : (
          <div className={appStyles.emptyState}>Select a section to view recipes.</div>
        )}
      </div>
    </section>
  );
}