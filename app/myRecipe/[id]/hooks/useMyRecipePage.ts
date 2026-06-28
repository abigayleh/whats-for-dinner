"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../AuthContext';
import type { CustomRecipe } from '../../../savedRecipes/types';
import type { EditableIngredient } from './types';
import { parseQuantityInput } from '../../../utils/parseQuantity';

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

  const [editTitle, setEditTitle] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editIngredients, setEditIngredients] = useState<EditableIngredient[]>([]);
  const [editSteps, setEditSteps] = useState<string[]>([]);
  const [ingredientNameInput, setIngredientNameInput] = useState('');
  const [ingredientQuantityInput, setIngredientQuantityInput] = useState('');
  const [ingredientMeasurementInput, setIngredientMeasurementInput] = useState('cups');
  const [stepInput, setStepInput] = useState('');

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

    setEditTitle(recipe.name || '');
    setEditImageUrl(recipe.imageUrl || '');
    setEditIngredients(
      Array.isArray(recipe.ingredients)
        ? recipe.ingredients.map((ingredient) => ({
            name: ingredient.name,
            quantity: Number(ingredient.quantity) || 0,
            measurement: ingredient.measurement || 'cups',
          }))
        : []
    );
    setEditSteps(Array.isArray(recipe.steps) ? [...recipe.steps] : []);
    setIngredientNameInput('');
    setIngredientQuantityInput('');
    setIngredientMeasurementInput('cups');
    setStepInput('');
    setIsEditOpen(true);
  };

  const closeEditModal = () => {
    if (isSavingEdit) return;
    setIsEditOpen(false);
  };

  const handleEditImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setEditImageUrl((reader.result as string) || '');
    };
    reader.readAsDataURL(file);
  };

  const addEditIngredient = () => {
    const parsedQuantity = parseQuantityInput(ingredientQuantityInput);
    if (!ingredientNameInput.trim() || parsedQuantity === null) {
      alert('Please fill in ingredient name and a valid quantity (e.g. 0.25 or 1/4)');
      return;
    }

    setEditIngredients((prev) => [
      ...prev,
      {
        name: ingredientNameInput.trim(),
        quantity: parsedQuantity,
        measurement: ingredientMeasurementInput,
      },
    ]);
    setIngredientNameInput('');
    setIngredientQuantityInput('');
    setIngredientMeasurementInput('cups');
  };

  const removeEditIngredient = (index: number) => {
    setEditIngredients((prev) => prev.filter((_ingredient, i) => i !== index));
  };

  const addEditStep = () => {
    if (!stepInput.trim()) return;
    setEditSteps((prev) => [...prev, stepInput.trim()]);
    setStepInput('');
  };

  const removeEditStep = (index: number) => {
    setEditSteps((prev) => prev.filter((_step, i) => i !== index));
  };

  const editEditIngredient = (index: number, updatedIngredient: EditableIngredient) => {
    setEditIngredients((prev) =>
      prev.map((ingredient, i) => (i === index ? updatedIngredient : ingredient))
    );
  };

  const editEditStep = (index: number, newValue: string) => {
    setEditSteps((prev) =>
      prev.map((step, i) => (i === index ? newValue : step))
    );
  };

  const handleSaveEdit = async () => {
    if (!recipe) return;

    const currentRecipeId = recipe.recipeId || recipe.id || recipeId;
    if (!currentRecipeId) return;

    setIsSavingEdit(true);
    try {
      const payload = {
        name: editTitle.trim(),
        imageUrl: editImageUrl,
        ingredients: editIngredients,
        steps: editSteps,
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
    editForm: {
      editTitle,
      setEditTitle,
      editImageUrl,
      editIngredients,
      editSteps,
      ingredientNameInput,
      setIngredientNameInput,
      ingredientQuantityInput,
      setIngredientQuantityInput,
      ingredientMeasurementInput,
      setIngredientMeasurementInput,
      stepInput,
      setStepInput,
    },
  };
}