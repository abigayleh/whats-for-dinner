"use client";

import Image from 'next/image';
import Link from 'next/link';
import { IconButton, Tooltip } from '@mui/material';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import RecipeRating from '../../../components/RecipeRating/RecipeRating';
import RecipeTiles from '../../components/RecipeTiles';
import type { CustomRecipe, Recipe } from '../types';
import type { SavedRecipesSectionProps } from './types';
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
              {myRecipes.map((recipe: CustomRecipe) => (
                <div key={recipe.recipeId || recipe.id} className={appStyles.recipeCard}>
                  <Link href={`/myRecipe/${recipe.recipeId || recipe.id}`}>
                    <span>{recipe.name}</span>
                    {recipe.imageUrl ? (
                      <Image src={recipe.imageUrl} alt={recipe.name} width={450} height={320} />
                    ) : (
                      <div className={appStyles.placeholderImage}>No image</div>
                    )}
                  </Link>
                  <div className={styles.myRecipeActions}>
                    <Tooltip title="Edit recipe" arrow>
                      <span>
                        <IconButton
                          className={styles.myRecipeActionButton}
                          onClick={() => viewModel.openEditModal(recipe)}
                          aria-label="Edit recipe"
                        >
                          <EditOutlinedIcon />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Delete recipe" arrow>
                      <span>
                        <IconButton
                          className={`${styles.myRecipeActionButton} ${styles.myRecipeDeleteButton}`}
                          onClick={() => viewModel.openDeleteModal(recipe)}
                          disabled={deletingRecipeId === (recipe.recipeId || recipe.id)}
                          aria-label="Delete recipe"
                        >
                          <DeleteOutlineIcon />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Save to my folder" arrow>
                      <span>
                        <IconButton
                          className={styles.myRecipeActionButton}
                          onClick={() => viewModel.openRecipeFolderModal(recipe.recipeId || recipe.id || '')}
                          aria-label="Save to folder"
                        >
                          <FolderOpenIcon style={{ color: 'grey' }} />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </div>
                </div>
              ))}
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
            <RecipeTiles
              items={savedRecipes.map((recipe: Recipe) => ({
                id: recipe.id,
                title: recipe.title,
                image: recipe.image,
                href: `/recipe/${recipe.id}`,
              }))}
              renderFooter={(item) => {
                const matchedRecipe = savedRecipes.find((recipe) => String(recipe.id) === String(item.id));
                if (!matchedRecipe) return null;

                return (
                  <RecipeRating
                    recipeId={matchedRecipe.id}
                    userRating={matchedRecipe.spoonacularScore}
                    cookTime={matchedRecipe.readyInMinutes}
                  />
                );
              }}
            />
          </>
        ) : activeSection === 'wantToTry' ? (
          <>
            <h2 className={appStyles.sectionTitle}>Want to Try</h2>
            <RecipeTiles
              items={wantToTry.map((recipe: Recipe) => ({
                id: recipe.id,
                title: recipe.title,
                image: recipe.image,
                href: `/recipe/${recipe.id}`,
              }))}
              renderFooter={(item) => {
                const matchedRecipe = wantToTry.find((recipe) => String(recipe.id) === String(item.id));
                if (!matchedRecipe) return null;

                return (
                  <RecipeRating
                    recipeId={matchedRecipe.id}
                    userRating={matchedRecipe.spoonacularScore}
                    cookTime={matchedRecipe.readyInMinutes}
                  />
                );
              }}
            />
          </>
        ) : activeFolder ? (
          <>
            <div className={styles.folderSummaryRow}>
              <h2 className={appStyles.sectionTitle}>{activeFolder.name}</h2>
              <div className={styles.folderActions}>
                <button
                  type="button"
                  className={styles.folderEditButton}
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
                  <div
                    key={`${activeFolder.id || activeFolder.name}-${recipe.recipeId}-${recipe.isMyRecipe ? 'mine' : 'ext'}`}
                    className={appStyles.recipeCard}
                  >
                    <div className={styles.folderRecipeActions}>
                      <Tooltip title="Remove from folder" arrow>
                        <span>
                          <IconButton
                            onClick={() => viewModel.handleRemoveFolderRecipe(activeFolder, recipe)}
                            disabled={
                              removingFolderRecipeKey ===
                              `${activeFolder.id}:${recipe.recipeId}:${recipe.isMyRecipe ? 'mine' : 'ext'}`
                            }
                          >
                            <DeleteOutlineIcon style={{ color: '#9f1239' }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </div>
                    <Link href={recipe.isMyRecipe ? `/myRecipe/${recipe.recipeId}` : `/recipe/${recipe.recipeId}`}>
                      <span>{recipe.title}</span>
                      {recipe.image ? (
                        <Image src={recipe.image} alt={recipe.title} width={450} height={320} unoptimized={recipe.isMyRecipe} />
                      ) : (
                        <div className={appStyles.placeholderImage}>No image</div>
                      )}
                    </Link>
                  </div>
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