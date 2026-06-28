import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Ingredient, Recipe } from '../types';

export function useRecipeDetails(recipeId: string) {
  const [currentServings, setCurrentServings] = useState(1);
  const recipeQuery = useQuery({
    queryKey: ['spoonacularRecipeDetails', { recipeId }],
    enabled: Boolean(recipeId),
    queryFn: async () => {
      const res = await fetch(
        `https://api.spoonacular.com/recipes/${recipeId}/information?apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}`
      );

      if (!res.ok) {
        throw new Error('Failed to fetch recipe');
      }

      return (await res.json()) as Recipe;
    },
    staleTime: 5 * 60 * 1000,
  });

  const recipe = recipeQuery.data || null;
  const loading = recipeQuery.isLoading;
  const error = recipeQuery.error instanceof Error ? recipeQuery.error.message : null;

  useEffect(() => {
    if (!recipe) return;
    setCurrentServings(recipe.servings || 1);
  }, [recipe]);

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
