"use client";

import Image from 'next/image';
import Link from 'next/link';
import { IconButton, Tooltip } from '@mui/material';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FavoriteIcon from '@mui/icons-material/Favorite';
import RecipeCard from '../../../components/RecipeCard/RecipeCard';
import { useAuth } from '../../AuthContext';
import type { CustomRecipe, Recipe } from '../types';
import type { SavedRecipesSectionProps } from './types';
import styles from '../styles.module.scss';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesSection({ viewModel }: SavedRecipesSectionProps) {
  const { user } = useAuth();

  const {
    loading,
    activeSection,
    activeFolder,
    myRecipes,
    savedRecipes,
    wantToTry,
    deletingRecipeId,
    removingFolderRecipeKey,
  } = viewModel;

  return (
    <section className={appStyles.sectionContent}>
      <div key={String(activeSection)} className={appStyles.sectionSwitchContent}>
        {loading ? (
          <div className={appStyles.loading}>
            <Image src="/loading.gif" alt="Loading..." width={360} height={220} unoptimized />
            <span className="text-2xl font-bold">Getting your order ready...</span>
          </div>
        ) : activeSection === 'myRecipes' ? (
          <>
            <h2 className={appStyles.sectionTitle}>My Recipes</h2>
            <div className={appStyles.cardsGrid}>
              {myRecipes.map((recipe: CustomRecipe) => {
                const recipeId = String(recipe.recipeId || recipe.id || '').trim();
                const favoriteActive = savedRecipes.some(
                  (item) => String(item.id) === recipeId && Boolean(item.isMyRecipe)
                );
                const wantToTryActive = wantToTry.some(
                  (item) => String(item.id) === recipeId && Boolean(item.isMyRecipe)
                );

                return (
                  <RecipeCard
                    key={recipe.recipeId || recipe.id}
                    recipe={{
                      id: recipe.recipeId || recipe.id || '',
                      title: recipe.name,
                      image: recipe.imageUrl,
                    }}
                    href={`/myRecipe/${recipe.recipeId || recipe.id}`}
                    actions={
                      <div className={styles.myRecipeActions}>
                        <Tooltip title="Edit recipe" arrow>
                          <span>
                            <IconButton
                              className={styles.myRecipeActionButton}
                              onClick={(e) => {
                                e.preventDefault();
                                viewModel.openEditModal(recipe);
                              }}
                              aria-label="Edit recipe"
                              size="small"
                            >
                              <EditOutlinedIcon />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Delete recipe" arrow>
                          <span>
                            <IconButton
                              className={`${styles.myRecipeActionButton} ${styles.myRecipeDeleteButton}`}
                              onClick={(e) => {
                                e.preventDefault();
                                viewModel.openDeleteModal(recipe);
                              }}
                              disabled={deletingRecipeId === (recipe.recipeId || recipe.id)}
                              aria-label="Delete recipe"
                              size="small"
                            >
                              <DeleteOutlineIcon />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Favorite" arrow>
                          <span>
                            <IconButton
                              className={`${styles.myRecipeActionButton} ${favoriteActive ? styles.myRecipeFavoriteActive : ''}`}
                              onClick={(e) => {
                                e.preventDefault();
                                viewModel.toggleMyRecipeSavedStatus(recipeId, 'favorite');
                              }}
                              aria-label="Favorite my recipe"
                              disabled={!recipeId || !user}
                              size="small"
                            >
                              <FavoriteIcon />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Want to try" arrow>
                          <span>
                            <IconButton
                              className={`${styles.myRecipeActionButton} ${wantToTryActive ? styles.myRecipeWantToTryActive : ''}`}
                              onClick={(e) => {
                                e.preventDefault();
                                viewModel.toggleMyRecipeSavedStatus(recipeId, 'wantToTry');
                              }}
                              aria-label="Want to try my recipe"
                              disabled={!recipeId || !user}
                              size="small"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill={wantToTryActive ? 'gold' : 'grey'}>
                                <path d="M177-560q14-36 4.5-64T149-680q-33-40-43.5-75.5T102-840h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78ZM200-160q-50 0-85-35t-35-85v-200h561q5-34 27-59.5t54-36.5l185-62 25 76-185 62q-12 4-19.5 14.5T720-462v182q0 50-35 85t-85 35H200Zm0-80h400q17 0 28.5-11.5T640-280v-120H160v120q0 17 11.5 28.5T200-240Zm200-80Z" />
                              </svg>
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Save to my folder" arrow>
                          <span>
                            <IconButton
                              className={styles.myRecipeActionButton}
                              onClick={(e) => {
                                e.preventDefault();
                                viewModel.openRecipeFolderModal(recipe.recipeId || recipe.id || '');
                              }}
                              aria-label="Save to folder"
                              size="small"
                            >
                              <FolderOpenIcon style={{ color: 'grey' }} />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </div>
                    }
                  />
                );
              })}
            </div>
            <div className={styles.addRecipeRow}>
              <Link href="/addRecipe" className={styles.addRecipeButton}>
                Add Recipe
              </Link>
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

            {activeFolder.resolvedRecipes.length === 0 ? (
              <div className={appStyles.emptyState}>No recipes in this folder.</div>
            ) : (
              <div className={appStyles.cardsGrid}>
                {activeFolder.resolvedRecipes.map((recipe) => (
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