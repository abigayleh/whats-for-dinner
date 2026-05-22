export interface RecipeFormData {
  title: string;
  image: FileList | null;
  ingredients: { name: string; quantity: number; unit: string }[];
  steps: { value: string }[];
  ingredientName: string;
  ingredientQuantity: string;
  ingredientUnit: string;
  stepInput: string;
}