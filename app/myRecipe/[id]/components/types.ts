import type { CustomRecipe } from '../../../savedRecipes/types';

export interface RecipeDetailsProps {
  recipe: CustomRecipe;
  onEdit: () => void;
  onDelete: () => void;
  onConvertIngredient: (index: number, quantity: number, measurement: string) => void;
  onConvertAll: () => void;
}

export interface DeleteRecipeModalProps {
  open: boolean;
  recipeName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}
