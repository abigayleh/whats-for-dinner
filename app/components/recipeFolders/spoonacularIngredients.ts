export interface SpoonacularIngredientLike {
  name?: string;
  nameClean?: string;
  originalName?: string;
}

export interface SpoonacularRecipeWithIngredients {
  extendedIngredients?: SpoonacularIngredientLike[];
}

export function getSpoonacularIngredientNames(recipe?: SpoonacularRecipeWithIngredients): string[] {
  return (recipe?.extendedIngredients || [])
    .map((ingredient) => ingredient.nameClean || ingredient.name || ingredient.originalName || '')
    .filter(Boolean);
}
