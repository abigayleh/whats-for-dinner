import { describe, expect, it } from 'vitest';
import { groupIngredientsBySections, groupSteps } from '@/app/utils/recipeSections';
import type {
  CustomRecipeIngredient,
  IngredientSectionMarker,
  RecipeStep,
} from '@/app/savedRecipes/types';

const step = (text: string, isHeader = false): RecipeStep => ({ text, isHeader });

const ing = (name: string): CustomRecipeIngredient => ({ name, quantity: 1, measurement: 'cups' });

describe('groupSteps', () => {
  it('returns an empty array for no steps', () => {
    expect(groupSteps([])).toEqual([]);
  });

  it('returns a single null-titled section when there are no headers', () => {
    const steps = [step('mix'), step('bake')];
    expect(groupSteps(steps)).toEqual([{ title: null, steps }]);
  });

  it('splits into titled sections at each header', () => {
    const result = groupSteps([
      step('Dough', true),
      step('knead'),
      step('Icing', true),
      step('whisk'),
    ]);
    expect(result).toEqual([
      { title: 'Dough', steps: [step('knead')] },
      { title: 'Icing', steps: [step('whisk')] },
    ]);
  });

  it('keeps a leading null section for steps before the first header', () => {
    const result = groupSteps([step('preheat'), step('Dough', true), step('knead')]);
    expect(result).toEqual([
      { title: null, steps: [step('preheat')] },
      { title: 'Dough', steps: [step('knead')] },
    ]);
  });

  it('keeps an empty titled section (header with no steps)', () => {
    const result = groupSteps([step('Empty', true)]);
    expect(result).toEqual([{ title: 'Empty', steps: [] }]);
  });
});

describe('groupIngredientsBySections', () => {
  const ingredients = [ing('a'), ing('b'), ing('c'), ing('d')];

  it('returns one null-titled section when there are no markers', () => {
    expect(groupIngredientsBySections(ingredients, undefined)).toEqual([
      {
        title: null,
        items: ingredients.map((ingredient, index) => ({ ingredient, index })),
      },
    ]);
  });

  it('treats an empty markers array like no markers', () => {
    const result = groupIngredientsBySections(ingredients, []);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBeNull();
    expect(result[0].items).toHaveLength(4);
  });

  it('preserves original flat-array indices in each item', () => {
    const markers: IngredientSectionMarker[] = [{ title: 'Icing', startIndex: 2 }];
    const result = groupIngredientsBySections(ingredients, markers);
    expect(result).toEqual([
      { title: null, items: [{ ingredient: ing('a'), index: 0 }, { ingredient: ing('b'), index: 1 }] },
      { title: 'Icing', items: [{ ingredient: ing('c'), index: 2 }, { ingredient: ing('d'), index: 3 }] },
    ]);
  });

  it('omits the leading null section when the first marker is at index 0', () => {
    const markers: IngredientSectionMarker[] = [{ title: 'All', startIndex: 0 }];
    const result = groupIngredientsBySections(ingredients, markers);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('All');
    expect(result[0].items).toHaveLength(4);
  });

  it('sorts unordered markers by startIndex', () => {
    const markers: IngredientSectionMarker[] = [
      { title: 'Second', startIndex: 3 },
      { title: 'First', startIndex: 1 },
    ];
    const result = groupIngredientsBySections(ingredients, markers);
    expect(result.map((s) => s.title)).toEqual([null, 'First', 'Second']);
    expect(result[1].items.map((i) => i.index)).toEqual([1, 2]);
    expect(result[2].items.map((i) => i.index)).toEqual([3]);
  });
});
