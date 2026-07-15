"use client";

import { useState } from 'react';
import type { ChangeEvent } from 'react';
import type { CustomRecipeIngredient, IngredientSectionMarker, RecipeStep } from '../savedRecipes/types';
import { useStepsEditor } from './useStepsEditor';
import { useIngredientLinesEditor, hydrateIngredientLines } from './useIngredientLinesEditor';

interface RecipeFormInit {
  title?: string;
  servings?: number;
  imageUrl?: string;
  ingredients?: CustomRecipeIngredient[];
  ingredientSections?: IngredientSectionMarker[];
  steps?: Array<string | RecipeStep>;
}

export interface RecipePayload {
  name: string;
  servings: number;
  imageUrl: string;
  ingredients: CustomRecipeIngredient[];
  ingredientSections: IngredientSectionMarker[];
  steps: RecipeStep[];
}

const DEFAULT_SERVINGS = 2;

function normalizeServings(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(1, Math.floor(parsed)) : DEFAULT_SERVINGS;
}

// The single form state behind both Add Recipe and the Edit Recipe modal (which is
// the same form, pre-filled). Also drives the Spoonacular fork flow.
export function useRecipeForm() {
  const [title, setTitle] = useState('');
  const [servings, setServings] = useState(DEFAULT_SERVINGS);
  const [imageUrl, setImageUrl] = useState('');
  const stepsEditor = useStepsEditor();
  const ingredientsEditor = useIngredientLinesEditor();

  const resetForm = (init: RecipeFormInit) => {
    setTitle(init.title || '');
    setServings(normalizeServings(init.servings));
    setImageUrl(init.imageUrl || '');
    ingredientsEditor.resetLines(hydrateIngredientLines(init.ingredients || [], init.ingredientSections));
    stepsEditor.resetSteps(init.steps || []);
  };

  const adjustServings = (delta: number) => setServings((prev) => Math.max(1, prev + delta));

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => setImageUrl((reader.result as string) || '');
    reader.readAsDataURL(file);
  };

  // Null means a line failed to parse — both editors surface their own inline errors.
  const buildPayload = (): RecipePayload | null => {
    const ingredientsResult = ingredientsEditor.validateAndParse();
    if ('errors' in ingredientsResult) return null;

    const stepsResult = stepsEditor.validateSteps();
    if ('errors' in stepsResult) return null;

    return {
      name: title.trim(),
      servings: normalizeServings(servings),
      imageUrl,
      ingredients: ingredientsResult.ingredients,
      ingredientSections: ingredientsResult.sections,
      steps: stepsResult.steps,
    };
  };

  const form = {
    title,
    setTitle,
    servings,
    setServings,
    adjustServings,
    imageUrl,
    setImageUrl,
    handleImageChange,
    stepsEditor,
    ingredientsEditor,
  };

  return { form, resetForm, buildPayload };
}

export type RecipeFormState = ReturnType<typeof useRecipeForm>['form'];
