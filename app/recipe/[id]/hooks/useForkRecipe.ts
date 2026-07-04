"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../AuthContext';
import { useRecipeEditForm } from '../../../hooks/useRecipeEditForm';
import type { Recipe } from '../types';

function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseInstructionsToSteps(instructions: string): string[] {
  if (!instructions) return [];

  const listItemMatches = Array.from(instructions.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi));
  if (listItemMatches.length > 0) {
    return listItemMatches.map((match) => stripHtmlTags(match[1])).filter(Boolean);
  }

  return stripHtmlTags(instructions)
    .split(/(?<=[.!?])\s+/)
    .map((step) => step.trim())
    .filter(Boolean);
}

export function useForkRecipe(recipe: Recipe | null) {
  const router = useRouter();
  const { convertSpoonacularToMyRecipe } = useAuth();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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

  const openEditModal = () => {
    if (!recipe) return;

    resetForm({
      title: recipe.title,
      imageUrl: recipe.image,
      ingredients: (recipe.extendedIngredients || []).map((ingredient) => {
        const original = ingredient.original || '';
        const name = original.split(' ').slice(2).join(' ') || original;
        return {
          name,
          quantity: Number(ingredient.amount) || 0,
          measurement: ingredient.unit || 'whole',
        };
      }),
      steps: parseInstructionsToSteps(recipe.instructions),
    });
    setIsEditOpen(true);
  };

  const closeEditModal = () => {
    if (isSaving) return;
    setIsEditOpen(false);
  };

  const handleSaveFork = async () => {
    if (!recipe) return;

    setIsSaving(true);
    try {
      const payload = {
        name: editForm.editTitle.trim(),
        imageUrl: editForm.editImageUrl,
        ingredients: editForm.editIngredients,
        steps: editForm.editSteps,
      };

      const { recipeId } = await convertSpoonacularToMyRecipe(recipe.id, payload);
      setIsEditOpen(false);
      router.push(`/myRecipe/${recipeId}`);
    } catch (error) {
      console.error('Error forking recipe:', error);
      alert('Could not save your changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return {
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
  };
}
