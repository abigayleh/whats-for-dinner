"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../AuthContext';
import type { CustomRecipe } from '../../../savedRecipes/types';
import { normalizeSteps } from '../../../savedRecipes/types';
import { useRecipeEditForm } from '../../../hooks/useRecipeEditForm';
import { convertToSystem, detectDominantSystem, type UnitSystem } from '../../../utils/unitConversion';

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
    stepsEditor,
    ingredientsEditor,
    editForm,
  } = useRecipeEditForm();

  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        const data = await getMyRecipeById(recipeId);
        setRecipe(data ? { ...data, steps: normalizeSteps(data.steps) } : data);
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
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
      ingredientSections: recipe.ingredientSections,
      steps: normalizeSteps(recipe.steps),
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

    const ingredientsResult = ingredientsEditor.validateAndParse();
    if ('errors' in ingredientsResult) return;

    const stepsResult = stepsEditor.validateSteps();
    if ('errors' in stepsResult) return;

    setIsSavingEdit(true);
    try {
      const payload = {
        name: editForm.editTitle.trim(),
        imageUrl: editForm.editImageUrl,
        ingredients: ingredientsResult.ingredients,
        ingredientSections: ingredientsResult.sections,
        steps: stepsResult.steps,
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

  const handleConvertIngredient = async (index: number, quantity: number, measurement: string) => {
    if (!recipe) return;

    const currentRecipeId = recipe.recipeId || recipe.id || recipeId;
    if (!currentRecipeId) return;

    const nextIngredients = recipe.ingredients.map((ingredient, i) =>
      i === index ? { ...ingredient, quantity, measurement } : ingredient
    );

    try {
      await updateMyRecipe(currentRecipeId, { ingredients: nextIngredients });
      clearSavedRecipesCache();
      setRecipe((prev) => (prev ? { ...prev, ingredients: nextIngredients } : prev));
    } catch (error) {
      console.error('Error converting ingredient unit:', error);
      alert('Could not convert this ingredient. Please try again.');
    }
  };

  const handleConvertAllIngredients = async () => {
    if (!recipe) return;

    const currentRecipeId = recipe.recipeId || recipe.id || recipeId;
    if (!currentRecipeId) return;

    const dominant = detectDominantSystem(recipe.ingredients.map((ingredient) => ingredient.measurement));
    if (!dominant) return;
    const targetSystem: UnitSystem = dominant === 'us' ? 'metric' : 'us';

    const nextIngredients = recipe.ingredients.map((ingredient) => {
      const converted = convertToSystem(ingredient.quantity, ingredient.measurement, targetSystem);
      return converted ? { ...ingredient, quantity: converted.quantity, measurement: converted.unit } : ingredient;
    });

    try {
      await updateMyRecipe(currentRecipeId, { ingredients: nextIngredients });
      clearSavedRecipesCache();
      setRecipe((prev) => (prev ? { ...prev, ingredients: nextIngredients } : prev));
    } catch (error) {
      console.error('Error converting ingredients:', error);
      alert('Could not convert ingredients. Please try again.');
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
    stepsEditor,
    ingredientsEditor,
    handleSaveEdit,
    handleConfirmDelete,
    handleConvertIngredient,
    handleConvertAllIngredients,
    editForm,
  };
}