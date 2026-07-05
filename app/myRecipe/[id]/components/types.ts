import type { ChangeEvent } from 'react';
import type { CustomRecipe } from '../../../savedRecipes/types';
import type { StepsEditorState } from '../../../hooks/useStepsEditor';
import type { IngredientLinesEditorState } from '../../../hooks/useIngredientLinesEditor';

export interface RecipeDetailsProps {
  recipe: CustomRecipe;
  onEdit: () => void;
  onDelete: () => void;
  onConvertIngredient: (index: number, quantity: number, measurement: string) => void;
  onConvertAll: () => void;
}

export interface EditFormState {
  editTitle: string;
  setEditTitle: (value: string) => void;
  editImageUrl: string;
}

export interface EditRecipeModalProps {
  open: boolean;
  isSaving: boolean;
  form: EditFormState;
  stepsEditor: StepsEditorState;
  ingredientsEditor: IngredientLinesEditorState;
  onClose: () => void;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSave: () => void;
}

export interface DeleteRecipeModalProps {
  open: boolean;
  recipeName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}
