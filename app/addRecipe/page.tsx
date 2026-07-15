"use client";

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../AuthContext';
import { useRecipeForm } from '../hooks/useRecipeForm';
import { useClearSavedRecipesCache } from '../hooks/useClearSavedRecipesCache';
import RecipeForm from '../components/recipeForm/RecipeForm';
import BackButton from '../../components/BackButton/BackButton';
import styles from './styles.module.scss';

export default function AddRecipePage() {
  const [isSaving, setIsSaving] = useState(false);
  const [importedSourceUrl, setImportedSourceUrl] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, addMyRecipe, addRecipeToFolder, updateRecipeNotes } = useAuth();
  const folderIdFromQuery = (searchParams.get('folderId') || '').trim();

  const { form, buildPayload } = useRecipeForm();
  const clearSavedRecipesCache = useClearSavedRecipesCache();

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const payload = buildPayload();
    if (!payload) return;

    setIsSaving(true);
    try {
      const createdRecipe = await addMyRecipe(payload);

      if (folderIdFromQuery && createdRecipe?.recipeId) {
        await addRecipeToFolder(folderIdFromQuery, {
          recipeId: String(createdRecipe.recipeId),
          isMyRecipe: true,
        });
      }

      if (importedSourceUrl && createdRecipe?.recipeId) {
        try {
          await updateRecipeNotes(
            String(createdRecipe.recipeId),
            `View original recipe here: ${importedSourceUrl}`,
            { isMyRecipe: true }
          );
        } catch (error) {
          console.error('Failed to save source link to notes:', error);
        }
      }

      clearSavedRecipesCache();
      if (typeof window !== 'undefined' && user?.uid && folderIdFromQuery) {
        sessionStorage.setItem(`savedRecipesAccordion:${user.uid}`, `folder:${folderIdFromQuery}`);
      }

      router.push('/savedRecipes');
    } catch (error) {
      console.error('Failed to save recipe:', error);
      alert('Could not save recipe. Please try again.');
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
