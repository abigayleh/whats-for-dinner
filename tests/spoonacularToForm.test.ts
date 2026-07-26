import { describe, expect, it } from 'vitest';
import { spoonacularToFormInit } from '@/app/myRecipe/[id]/edit/spoonacularToForm';
import type { Recipe, Ingredient } from '@/app/recipe/[id]/types';

const ingredient = (over: Partial<Ingredient> = {}): Ingredient => ({
  id: 'i1',
  original: '2 cups flour',
  amount: 2,
  unit: 'cups',
  ...over,
});

const recipe = (over: Partial<Recipe> = {}): Recipe => ({
  id: 's1',
  title: 'Pancakes',
  image: 'http://img/pancakes.jpg',
  servings: 4,
  readyInMinutes: 20,
  spoonacularScore: 88,
  instructions: '',
  extendedIngredients: [],
  ...over,
});

describe('spoonacularToFormInit — top-level fields', () => {
  it('maps title/servings/image and renames readyInMinutes/score', () => {
    const result = spoonacularToFormInit(recipe());
    expect(result).toMatchObject({
      title: 'Pancakes',
      servings: 4,
      cookTime: 20,
      rating: 88,
      imageUrl: 'http://img/pancakes.jpg',
    });
  });
});

describe('spoonacularToFormInit — ingredients', () => {
  it('returns [] when there are no ingredients', () => {
    expect(spoonacularToFormInit(recipe({ extendedIngredients: [] })).ingredients).toEqual([]);
  });

  it('tolerates a missing extendedIngredients array', () => {
    const r = recipe();
    // @ts-expect-error deliberately drop the field to test the || [] guard
    delete r.extendedIngredients;
    expect(spoonacularToFormInit(r).ingredients).toEqual([]);
  });

  it('drops the leading amount+unit tokens to derive the name', () => {
    const result = spoonacularToFormInit(recipe({ extendedIngredients: [ingredient()] }));
    expect(result.ingredients[0]).toEqual({ name: 'flour', quantity: 2, measurement: 'cups' });
  });

  it('keeps multi-word names after the first two tokens', () => {
    const result = spoonacularToFormInit(
      recipe({ extendedIngredients: [ingredient({ original: '1 cup brown sugar' })] })
    );
    expect(result.ingredients[0].name).toBe('brown sugar');
  });

  it('falls back to the full original when there are fewer than 3 tokens', () => {
    const result = spoonacularToFormInit(
      recipe({ extendedIngredients: [ingredient({ original: '2 eggs' })] })
    );
    expect(result.ingredients[0].name).toBe('2 eggs');
  });

  it('produces an empty name when original is empty', () => {
    const result = spoonacularToFormInit(
      recipe({ extendedIngredients: [ingredient({ original: '' })] })
    );
    expect(result.ingredients[0].name).toBe('');
  });

  it('coerces a non-numeric amount to 0', () => {
    const result = spoonacularToFormInit(
      recipe({ extendedIngredients: [ingredient({ amount: NaN })] })
    );
    expect(result.ingredients[0].quantity).toBe(0);
  });

  it('defaults an empty unit to "whole"', () => {
    const result = spoonacularToFormInit(
      recipe({ extendedIngredients: [ingredient({ unit: '' })] })
    );
    expect(result.ingredients[0].measurement).toBe('whole');
  });
});

describe('spoonacularToFormInit — steps', () => {
  it('returns [] for empty instructions', () => {
    expect(spoonacularToFormInit(recipe({ instructions: '' })).steps).toEqual([]);
  });

  it('parses <li> list items into individual steps', () => {
    const result = spoonacularToFormInit(
      recipe({ instructions: '<ol><li>Mix the batter</li><li>Cook on a griddle</li></ol>' })
    );
    expect(result.steps).toEqual(['Mix the batter', 'Cook on a griddle']);
  });

  it('decodes &amp; and collapses whitespace inside a step', () => {
    const result = spoonacularToFormInit(
      recipe({ instructions: '<li>Salt &amp;  pepper</li>' })
    );
    expect(result.steps).toEqual(['Salt & pepper']);
  });

  it('splits plain-text instructions on sentence boundaries', () => {
    const result = spoonacularToFormInit(
      recipe({ instructions: 'Mix well. Cook now! Serve?' })
    );
    expect(result.steps).toEqual(['Mix well.', 'Cook now!', 'Serve?']);
  });

  it('strips tags from non-list HTML before splitting', () => {
    const result = spoonacularToFormInit(
      recipe({ instructions: '<p>Mix well.</p><p>Then bake.</p>' })
    );
    expect(result.steps).toEqual(['Mix well.', 'Then bake.']);
  });
});