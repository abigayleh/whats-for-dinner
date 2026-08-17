"use client";

import { useState } from 'react';
import type { ChangeEvent } from 'react';
import type { CustomRecipeIngredient, IngredientSectionMarker, RecipeStep } from '../savedRecipes/types';
import { useStepsEditor } from './useStepsEditor';
import { useIngredientLinesEditor, hydrateIngredientLines } from './useIngredientLinesEditor';
import { ratingToStars } from '../utils/recipeRating';

interface RecipeFormInit {
  title?: string;
  servings?: number;
  cookTime?: number | null;
  // 0–100, as stored — the form converts it to stars itself.
  rating?: number | null;
  imageUrl?: string;
  ingredients?: CustomRecipeIngredient[];
  ingredientSections?: IngredientSectionMarker[];
  steps?: Array<string | RecipeStep>;
}

export interface RecipePayload {
  name: string;
  servings: number;
  cookTime: number | null;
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

// Blank, zero and garbage all mean "no cook time". Null rather than undefined —
// both recipe writes merge, so only an explicit null clears a saved value.
function normalizeCookTime(value: string): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

// The single form state behind both Add Recipe and the Edit Recipe modal (which is
// the same form, pre-filled). Also drives the Spoonacular fork flow.
export function useRecipeForm() {
  const [title, setTitle] = useState('');
  const [servings, setServings] = useState(DEFAULT_SERVINGS);
  const [cookTime, setCookTime] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const stepsEditor = useStepsEditor();
  const ingredientsEditor = useIngredientLinesEditor();

  const resetForm = (init: RecipeFormInit) => {
    setTitle(init.title || '');
    setServings(normalizeServings(init.servings));
    setCookTime(init.cookTime ? String(init.cookTime) : '');
    setRating(ratingToStars(init.rating));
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
  // buildPayload returns null when a line fails to parse. Callers must say so — a
  // silent return looks exactly like a dead Save button when the bad row is off-screen.
  const buildPayload = (): RecipePayload | null => {
    const ingredientsResult = ingredientsEditor.validateAndParse();
    if ('errors' in ingredientsResult) return null;

    const stepsResult = stepsEditor.validateSteps();
    if ('errors' in stepsResult) return null;

    return {
      name: title.trim(),
      servings: normalizeServings(servings),
      cookTime: normalizeCookTime(cookTime),
      imageUrl,
      ingredients: ingredientsResult.ingredients,
      ingredientSections: ingredientsResult.sections,
      steps: stepsResult.steps,
    };
  };

  // `rating` is deliberately absent from buildPayload: it is per-user and lives in
  // userRecipes, so saving it is a separate write (see useSaveRecipeRating).
  const form = {
    title,
    setTitle,
    servings,
    setServings,
    adjustServings,
    cookTime,
    setCookTime,
    rating,
    setRating,
    imageUrl,
    setImageUrl,
    handleImageChange,
    stepsEditor,
    ingredientsEditor,
  };

  return { form, resetForm, buildPayload };
}

export const RECIPE_VALIDATION_MESSAGE =
  'Check the highlighted lines — each ingredient needs a quantity and a name, and every section needs a title.';

export type RecipeFormState = ReturnType<typeof useRecipeForm>['form'];
