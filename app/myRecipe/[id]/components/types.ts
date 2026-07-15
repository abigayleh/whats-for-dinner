import type { CustomRecipe } from '../../../savedRecipes/types';
import type { RecipeFormState } from '../../../hooks/useRecipeForm';

export interface RecipeDetailsProps {
  recipe: CustomRecipe;
  onEdit: () => void;
  onDelete: () => void;
  onConvertIngredient: (index: number, quantity: number, measurement: string) => void;
  onConvertAll: () => void;
}

export interface EditRecipeModalProps {
  open: boolean;
  isSaving: boolean;
  form: RecipeFormState;
  onClose: () => void;
  onSave: () => void;
}

export interface DeleteRecipeModalProps {
  open: boolean;
  recipeName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}
