import type { CustomRecipe, Recipe } from './types';

export function mapCustomRecipeToRecipe(recipe: CustomRecipe): Recipe {
  return {
    id: String(recipe.recipeId || recipe.id || ''),
    title: recipe.name,
    image: recipe.imageUrl || '',
    spoonacularScore: 0,
    readyInMinutes: 0,
    isMyRecipe: true,
    ingredients: (recipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
  };
}
