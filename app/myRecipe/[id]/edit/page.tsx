"use client";

import React, { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import BackButton from '../../../../components/BackButton/BackButton';
import RecipeForm from '../../../components/recipeForm/RecipeForm';
import { useEditRecipePage } from './useEditRecipePage';
import styles from './styles.module.scss';

function EditRecipePageContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const recipeId = String(params?.id || '');
  const isFork = searchParams.get('source') === 'spoonacular';

  const { form, loading, notFound, isSaving, handleSave, handleCancel } = useEditRecipePage(recipeId, isFork);

  const backHref = isFork ? `/recipe/${recipeId}` : `/myRecipe/${recipeId}`;

  if (loading) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.loading}>Loading recipe...</div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.headerBack}>
          <BackButton fallbackHref="/savedRecipes" />
        </div>
        <header className={styles.pageHeader}>
          <h1>Recipe not found</h1>
        </header>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <div className={styles.headerBack}>
        <BackButton fallbackHref={backHref} />
      </div>

      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>{isFork ? 'Make it yours' : 'Edit recipe'}</p>
        <h1>{isFork ? 'Save to My Recipes' : 'Edit Recipe'}</h1>
        <p className={styles.subtitle}>
          {isFork
            ? 'Tweak anything you like — this saves as your own copy.'
            : 'Update the details and save your changes.'}
        </p>
      </header>

      <form
        className={styles.formContainer}
        onSubmit={(event) => {
          event.preventDefault();
          handleSave();
        }}
      >
        <RecipeForm form={form} />

        <div className={styles.saveRow}>
          <button type="button" className={styles.cancelButton} onClick={handleCancel} disabled={isSaving}>
            Cancel
          </button>
          <button className={styles.saveButton} type="submit" disabled={isSaving}>
            {isSaving ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

// useSearchParams() bails out of prerendering unless it sits under a Suspense boundary.
export default function EditRecipePage() {
  return (
    <Suspense fallback={null}>
      <EditRecipePageContent />
    </Suspense>
  );
}
