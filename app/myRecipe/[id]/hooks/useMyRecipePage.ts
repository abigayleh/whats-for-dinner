"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../AuthContext';
import type { CustomRecipe } from '../../../savedRecipes/types';
import { useRecipeEditForm } from '../../../hooks/useRecipeEditForm';

export function useMyRecipePage(recipeId: string) {
  const router = useRouter();
  const { user, getMyRecipeById, updateMyRecipe, deleteMyRecipe } = useAuth();

  const clearSavedRecipesCache = () => {
    if (typeof window !== 'undefined' && user?.uid) {
      sessionStorage.removeItem(`savedRecipesCache:${user.uid}`);
    }
  };

  const [recipe, setRecipe] = useState<CustomRecipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    resetForm,
    handleEditImageChange,
    addEditIngredient,
    removeEditIngredient,
    editEditIngredient,
    addEditStep,
    removeEditStep,
    editEditStep,
    editForm,
  } = useRecipeEditForm();

  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        const data = await getMyRecipeById(recipeId);
        setRecipe(data);
      } catch (error) {
        console.error('Failed to fetch custom recipe:', error);
        setRecipe(null);
      } finally {
        setLoading(false);
      }
    };

    if (recipeId) {
      fetchRecipe();
    } else {
      setLoading(false);
    }
  }, [getMyRecipeById, recipeId]);

  const openEditModal = () => {
    if (!recipe) return;

    resetForm({
      title: recipe.name,
      imageUrl: recipe.imageUrl,
      ingredients: Array.isArray(recipe.ingredients)
        ? recipe.ingredients.map((ingredient) => ({
            name: ingredient.name,
            quantity: Number(ingredient.quantity) || 0,
            measurement: ingredient.measurement || 'cups',
          }))
        : [],
      steps: Array.isArray(recipe.steps) ? recipe.steps : [],
    });
    setIsEditOpen(true);
  };

  const closeEditModal = () => {
    if (isSavingEdit) return;
    setIsEditOpen(false);
  };

  const handleSaveEdit = async () => {
    if (!recipe) return;

    const currentRecipeId = recipe.recipeId || recipe.id || recipeId;
    if (!currentRecipeId) return;

    setIsSavingEdit(true);
    try {
      const payload = {
        name: editForm.editTitle.trim(),
        imageUrl: editForm.editImageUrl,
        ingredients: editForm.editIngredients,
        steps: editForm.editSteps,
      };

      await updateMyRecipe(currentRecipeId, payload);
      clearSavedRecipesCache();
      setRecipe((prev) => (prev ? { ...prev, ...payload } : prev));
      setIsEditOpen(false);
    } catch (error) {
      console.error('Error updating recipe:', error);
      alert('Could not update recipe. Please try again.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!recipe) return;

    const currentRecipeId = recipe.recipeId || recipe.id || recipeId;
    if (!currentRecipeId) return;

    setIsDeleting(true);
    try {
      await deleteMyRecipe(currentRecipeId);
      clearSavedRecipesCache();
      router.push('/savedRecipes');
    } catch (error) {
      console.error('Error deleting recipe:', error);
      alert('Could not delete recipe. Please try again.');
      setIsDeleting(false);
    }
  };

  return {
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
    addEditIngredient,
    removeEditIngredient,
    editEditIngredient,
    addEditStep,
    removeEditStep,
    editEditStep,
    handleSaveEdit,
    handleConfirmDelete,
    editForm,
  };
}