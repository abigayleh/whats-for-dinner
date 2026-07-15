"use client";

import React from 'react';
import { useParams } from 'next/navigation';
import BackButton from '../../../components/BackButton/BackButton';
import RecipeDetails from './components/RecipeDetails';
import DeleteRecipeModal from './components/DeleteRecipeModal';
import { useMyRecipePage } from './hooks/useMyRecipePage';
import styles from './styles.module.scss';

export default function MyRecipePage() {
  const params = useParams<{ id: string }>();
  const recipeId = params?.id || '';
  const {
    recipe,
    loading,
    isDeleteOpen,
    isDeleting,
    setIsDeleteOpen,
    openEditPage,
    handleConfirmDelete,
    handleConvertIngredient,
    handleConvertAllIngredients,
  } = useMyRecipePage(recipeId);

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>Loading recipe...</div>
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className={styles.page}>
        <div className={styles.headerRow}>
          <div className={styles.headerBack}>
            <BackButton fallbackHref="/savedRecipes" />
          </div>
          <div className={styles.headerCenter}>
            <h1 className={styles.title}>Recipe not found</h1>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <RecipeDetails
        recipe={recipe}
        onEdit={openEditPage}
        onDelete={() => setIsDeleteOpen(true)}
        onConvertIngredient={handleConvertIngredient}
        onConvertAll={handleConvertAllIngredients}
      />

      <DeleteRecipeModal
        open={isDeleteOpen}
        recipeName={recipe.name}
        isDeleting={isDeleting}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
