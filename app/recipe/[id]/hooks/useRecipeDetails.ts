import { useEffect, useState } from 'react';
import type { Ingredient, Recipe } from '../types';

export function useRecipeDetails(recipeId: string) {
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [currentServings, setCurrentServings] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(
          `https://api.spoonacular.com/recipes/${recipeId}/information?apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}`
        );

        if (!res.ok) throw new Error('Failed to fetch recipe');

        const data = (await res.json()) as Recipe;
        setRecipe(data);
        setCurrentServings(data.servings || 1);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchRecipe();
  }, [recipeId]);

  const adjustServings = (delta: number) => {
    setCurrentServings((prev) => Math.max(1, prev + delta));
  };

  const getAdjustedAmount = (ingredient: Ingredient): string => {
    if (!recipe || !ingredient.amount) return ingredient.original;

    const ratio = currentServings / (recipe.servings || 1);
    const adjustedAmount = ingredient.amount * ratio;
    const rounded = Math.round(adjustedAmount * 100) / 100;

    return `${rounded} ${ingredient.unit || ''} ${ingredient.original.split(' ').slice(2).join(' ')}`.trim();
  };

  return {
    recipe,
    currentServings,
    loading,
    error,
    adjustServings,
    getAdjustedAmount,
  };
}
