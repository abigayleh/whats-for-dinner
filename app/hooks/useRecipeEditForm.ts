"use client";

import { useState } from 'react';
import type { CustomRecipeIngredient, IngredientSectionMarker, RecipeStep } from '../savedRecipes/types';
import { useStepsEditor } from './useStepsEditor';
import { useIngredientLinesEditor, hydrateIngredientLines } from './useIngredientLinesEditor';

interface RecipeEditFormInit {
  title?: string;
  imageUrl?: string;
  ingredients?: CustomRecipeIngredient[];
  ingredientSections?: IngredientSectionMarker[];
  steps?: Array<string | RecipeStep>;
}

export function useRecipeEditForm() {
  const [editTitle, setEditTitle] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const stepsEditor = useStepsEditor();
  const ingredientsEditor = useIngredientLinesEditor();

  const resetForm = (init: RecipeEditFormInit) => {
    setEditTitle(init.title || '');
    setEditImageUrl(init.imageUrl || '');
    ingredientsEditor.resetLines(hydrateIngredientLines(init.ingredients || [], init.ingredientSections));
    stepsEditor.resetSteps(init.steps || []);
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

  return {
    resetForm,
    handleEditImageChange,
    stepsEditor,
    ingredientsEditor,
    editForm: {
      editTitle,
      setEditTitle,
      editImageUrl,
    },
  };
}
