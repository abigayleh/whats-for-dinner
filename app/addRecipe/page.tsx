"use client";

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../AuthContext';
import { useToast } from '../ToastContext';
import { RECIPE_VALIDATION_MESSAGE, useRecipeForm } from '../hooks/useRecipeForm';
import { useSaveRecipeRating } from '../hooks/useSaveRecipeRating';
import RecipeForm from '../components/recipeForm/RecipeForm';
import BackButton from '../../components/BackButton/BackButton';
import styles from './styles.module.scss';

function AddRecipePageContent() {
  const [isSaving, setIsSaving] = useState(false);
  const [importedSourceUrl, setImportedSourceUrl] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, addMyRecipe, addRecipeToFolder, updateRecipeNotes } = useAuth();
  const folderIdFromQuery = (searchParams.get('folderId') || '').trim();

  const { form, buildPayload } = useRecipeForm();
  const saveRating = useSaveRecipeRating();
  const { showToast } = useToast();

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const payload = buildPayload();
    if (!payload) {
      showToast(RECIPE_VALIDATION_MESSAGE);
      return;
    }

    setIsSaving(true);
    try {
      const createdRecipe = await addMyRecipe(payload);
      const newRecipeId = createdRecipe?.recipeId ? String(createdRecipe.recipeId) : null;

      if (newRecipeId && folderIdFromQuery) {
        await addRecipeToFolder(folderIdFromQuery, { recipeId: newRecipeId, isMyRecipe: true });
      }

      // The rating and the imported-source note are best-effort extras on an already-saved
      // recipe, so they must never sit in the critical path — awaiting a write that never
      // settled is what used to strand this form on "Saving Recipe..." indefinitely.
      // Skipped when unrated: there'd be nothing to store, and the write would only create
      // a userRecipes doc for isUserRecipeDataEmpty to delete again.
      if (newRecipeId && form.rating) {
        void saveRating(newRecipeId, form.rating);
      }

      if (newRecipeId && importedSourceUrl) {
        void updateRecipeNotes(newRecipeId, `View original recipe here: ${importedSourceUrl}`, {
          isMyRecipe: true,
        }).catch((error: unknown) => console.error('Failed to save source link to notes:', error));
      }

      if (typeof window !== 'undefined' && user?.uid && folderIdFromQuery) {
        sessionStorage.setItem(
          `savedRecipesFilters:${user.uid}`,
          JSON.stringify([`folder:${folderIdFromQuery}`])
        );
      }

      router.push('/savedRecipes');
    } catch (error) {
      console.error('Failed to save recipe:', error);
      showToast('Could not save recipe. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.headerBack}>
        <BackButton fallbackHref="/savedRecipes" />
      </div>

      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>New recipe</p>
        <h1>Add a Recipe</h1>
        <p className={styles.subtitle}>Start from a link, or fill it in yourself. One step at a time.</p>
      </header>

      <form className={styles.formContainer} onSubmit={onSubmit}>
        <RecipeForm form={form} showImport onImportedSourceUrl={setImportedSourceUrl} />

        <div className={styles.saveRow}>
          <button className={styles.saveButton} type="submit" disabled={isSaving}>
            {isSaving ? 'Saving Recipe...' : 'Save Recipe'}
          </button>
        </div>
      </form>
    </div>
  );
}

// useSearchParams() bails out of prerendering unless it sits under a Suspense boundary.
export default function AddRecipePage() {
  return (
    <Suspense fallback={null}>
      <AddRecipePageContent />
    </Suspense>
  );
}
