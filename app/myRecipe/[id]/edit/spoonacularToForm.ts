import type { Recipe } from '../../../recipe/[id]/types';

function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseInstructionsToSteps(instructions: string): string[] {
  if (!instructions) return [];

  const listItemMatches = Array.from(instructions.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi));
  if (listItemMatches.length > 0) {
    return listItemMatches.map((match) => stripHtmlTags(match[1])).filter(Boolean);
  }

  return stripHtmlTags(instructions)
    .split(/(?<=[.!?])\s+/)
    .map((step) => step.trim())
    .filter(Boolean);
}

// Best-effort conversion of a Spoonacular recipe into the custom-recipe form shape,
// so forking one opens the same pre-filled form as editing your own.
export function spoonacularToFormInit(recipe: Recipe) {
  return {
    title: recipe.title,
    servings: recipe.servings,
    cookTime: recipe.readyInMinutes,
    rating: recipe.spoonacularScore,
    imageUrl: recipe.image,
    ingredients: (recipe.extendedIngredients || []).map((ingredient) => {
      const original = ingredient.original || '';
      const name = original.split(' ').slice(2).join(' ') || original;
      return {
        name,
        quantity: Number(ingredient.amount) || 0,
        measurement: ingredient.unit || 'whole',
      };
    }),
    steps: parseInstructionsToSteps(recipe.instructions),
  };
}
