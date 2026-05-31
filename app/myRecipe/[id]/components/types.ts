import type { ChangeEvent } from 'react';
import type { CustomRecipe } from '../../../savedRecipes/types';
import type { EditableIngredient } from '../hooks/types';

export interface RecipeDetailsProps {
  recipe: CustomRecipe;
  onEdit: () => void;
  onDelete: () => void;
}

export interface EditFormState {
  editTitle: string;
  setEditTitle: (value: string) => void;
  editImageUrl: string;
  editIngredients: EditableIngredient[];
  editSteps: string[];
  ingredientNameInput: string;
  setIngredientNameInput: (value: string) => void;
  ingredientQuantityInput: string;
  setIngredientQuantityInput: (value: string) => void;
  ingredientMeasurementInput: string;
  setIngredientMeasurementInput: (value: string) => void;
  stepInput: string;
  setStepInput: (value: string) => void;
}

export interface EditRecipeModalProps {
  open: boolean;
  isSaving: boolean;
  form: EditFormState;
  onClose: () => void;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onAddIngredient: () => void;
  onRemoveIngredient: (index: number) => void;
  onEditIngredient: (index: number, updatedIngredient: EditableIngredient) => void;
  onAddStep: () => void;
  onRemoveStep: (index: number) => void;
  onEditStep: (index: number, newValue: string) => void;
  onSave: () => void;
}

export interface DeleteRecipeModalProps {
  open: boolean;
  recipeName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}