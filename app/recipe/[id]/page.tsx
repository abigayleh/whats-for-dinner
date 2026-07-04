'use client';

import React from 'react';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import BackButton from '../../../components/BackButton/BackButton';
import RecipeNotes from '../../../components/RecipeNotes/RecipeNotes';
import EditRecipeModal from '../../myRecipe/[id]/components/EditRecipeModal';
import RecipeIngredientsCard from './components/RecipeIngredientsCard';
import { useRecipeDetails } from './hooks/useRecipeDetails';
import { useIsRecipeSaved } from './hooks/useIsRecipeSaved';
import { useForkRecipe } from './hooks/useForkRecipe';
import styles from './styles.module.scss';

export default function RecipePage() {
  const params = useParams<{ id: string }>();
  const recipeId = String(params?.id || '');
  const { recipe, currentServings, loading, error, adjustServings, getAdjustedAmount } = useRecipeDetails(recipeId);
  const isSaved = useIsRecipeSaved(recipeId);
  const {
    isEditOpen,
    isSaving,
    openEditModal,
    closeEditModal,
    handleEditImageChange,
    addEditIngredient,
    removeEditIngredient,
    editEditIngredient,
    addEditStep,
    removeEditStep,
    editEditStep,
    handleSaveFork,
    editForm,
  } = useForkRecipe(recipe);

  if (loading) return <div className={styles.page}>Loading...</div>;
  if (error || !recipe) return <div className={styles.page}>Error: {error}</div>;

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headerBack}>
          <BackButton fallbackHref="/" />
        </div>
        <h1 className={styles.title}>{recipe.title}</h1>
        {isSaved && (
          <div className={styles.headerActions}>
            <button type="button" className={styles.editButton} onClick={openEditModal}>
              Edit
            </button>
          </div>
        )}
      </div>
      <div>
        <div className={styles.hero}>
          <div className={styles.imageCard}>
            <Image src={recipe.image} alt={recipe.title} width={550} height={380} />
          </div>
          <RecipeIngredientsCard
            recipe={recipe}
            currentServings={currentServings}
            onAdjustServings={adjustServings}
            getAdjustedAmount={getAdjustedAmount}
          />
        </div>
        <div className={styles.stepsCard}>
          <h2 className={styles.sectionTitle}>Steps</h2>
          <div
            dangerouslySetInnerHTML={{ __html: recipe.instructions }}
          />
        </div>

        {isSaved && <RecipeNotes recipeId={recipeId} />}
      </div>

      <EditRecipeModal
        open={isEditOpen}
        isSaving={isSaving}
        form={editForm}
        onClose={closeEditModal}
        onImageChange={handleEditImageChange}
        onAddIngredient={addEditIngredient}
        onRemoveIngredient={removeEditIngredient}
        onEditIngredient={editEditIngredient}
        onAddStep={addEditStep}
        onRemoveStep={removeEditStep}
        onEditStep={editEditStep}
        onSave={handleSaveFork}
      />
    </div>
  );
}
