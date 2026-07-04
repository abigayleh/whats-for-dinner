"use client";

import { useState } from 'react';
import { parseQuantityInput } from '../utils/parseQuantity';

export interface EditableIngredient {
  name: string;
  quantity: number;
  measurement: string;
}

interface RecipeEditFormInit {
  title?: string;
  imageUrl?: string;
  ingredients?: EditableIngredient[];
  steps?: string[];
}

export function useRecipeEditForm() {
  const [editTitle, setEditTitle] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editIngredients, setEditIngredients] = useState<EditableIngredient[]>([]);
  const [editSteps, setEditSteps] = useState<string[]>([]);
  const [ingredientNameInput, setIngredientNameInput] = useState('');
  const [ingredientQuantityInput, setIngredientQuantityInput] = useState('');
  const [ingredientMeasurementInput, setIngredientMeasurementInput] = useState('cups');
  const [stepInput, setStepInput] = useState('');

  const resetForm = (init: RecipeEditFormInit) => {
    setEditTitle(init.title || '');
    setEditImageUrl(init.imageUrl || '');
    setEditIngredients(init.ingredients ? [...init.ingredients] : []);
    setEditSteps(init.steps ? [...init.steps] : []);
    setIngredientNameInput('');
    setIngredientQuantityInput('');
    setIngredientMeasurementInput('cups');
    setStepInput('');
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

  const editEditIngredient = (index: number, updatedIngredient: EditableIngredient) => {
    setEditIngredients((prev) => prev.map((ingredient, i) => (i === index ? updatedIngredient : ingredient)));
  };

  const addEditStep = () => {
    if (!stepInput.trim()) return;
    setEditSteps((prev) => [...prev, stepInput.trim()]);
    setStepInput('');
  };

  const removeEditStep = (index: number) => {
    setEditSteps((prev) => prev.filter((_step, i) => i !== index));
  };

  const editEditStep = (index: number, newValue: string) => {
    setEditSteps((prev) => prev.map((step, i) => (i === index ? newValue : step)));
  };

  return {
    resetForm,
    handleEditImageChange,
    addEditIngredient,
    removeEditIngredient,
    editEditIngredient,
    addEditStep,
    removeEditStep,
    editEditStep,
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
