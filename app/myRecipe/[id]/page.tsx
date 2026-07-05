"use client";

import React from 'react';
import { useParams } from 'next/navigation';
import BackButton from '../../../components/BackButton/BackButton';
import RecipeDetails from './components/RecipeDetails';
import EditRecipeModal from './components/EditRecipeModal';
import DeleteRecipeModal from './components/DeleteRecipeModal';
import { useMyRecipePage } from './hooks/useMyRecipePage';
import styles from './styles.module.scss';

export default function MyRecipePage() {
  const params = useParams<{ id: string }>();
  const recipeId = params?.id || '';
  const {
    recipe,
    loading,
    isEditOpen,
    isSavingEdit,
    isDeleteOpen,
    isDeleting,
    setIsDeleteOpen,
    openEditModal,
    closeEditModal,
    handleEditImageChange,
    stepsEditor,
    ingredientsEditor,
    handleSaveEdit,
    handleConfirmDelete,
    handleConvertIngredient,
    handleConvertAllIngredients,
    editForm,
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
          <h1 className={styles.title}>Recipe not found</h1>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <RecipeDetails
        recipe={recipe}
        onEdit={openEditModal}
        onDelete={() => setIsDeleteOpen(true)}
        onConvertIngredient={handleConvertIngredient}
        onConvertAll={handleConvertAllIngredients}
      />

      <EditRecipeModal
        open={isEditOpen}
        isSaving={isSavingEdit}
        form={editForm}
        stepsEditor={stepsEditor}
        ingredientsEditor={ingredientsEditor}
        onClose={closeEditModal}
        onImageChange={handleEditImageChange}
        onSave={handleSaveEdit}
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
