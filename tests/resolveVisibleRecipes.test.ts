import { describe, expect, it } from 'vitest';

import { resolveVisibleRecipes } from '@/app/components/recipeBrowser/resolveVisibleRecipes';
import type { ResolveVisibleRecipesParams } from '@/app/components/recipeBrowser/resolveVisibleRecipes';
import type { CustomRecipe, FolderWithResolvedRecipes, Recipe } from '@/app/savedRecipes/types';

const myRecipe = (name: string, cookTime?: number, ingredient = 'flour'): CustomRecipe => ({
  recipeId: name.toLowerCase().replace(/\s+/g, '-'),
  name,
  imageUrl: '',
  steps: [],
  ingredients: [{ name: ingredient, quantity: 1, measurement: 'cup' }],
  cookTime,
});

const saved = (id: string, title: string, extra: Partial<Recipe> = {}): Recipe => ({
  id,
  title,
  image: '',
  ...extra,
});

const folder = (name: string, recipes: FolderWithResolvedRecipes['resolvedRecipes']): FolderWithResolvedRecipes => ({
  id: name.toLowerCase(),
  name,
  userId: 'u1',
  recipes: [],
  resolvedRecipes: recipes,
});

function resolve(overrides: Partial<ResolveVisibleRecipesParams> = {}) {
  return resolveVisibleRecipes({
    singleSelectionKey: 'all',
    selectedFilterKeys: new Set(['all']),
    myRecipes: [],
    savedRecipes: [],
    wantToTry: [],
    activeFolder: null,
    allSavedResults: [],
    combinedFilterResults: [],
    recipeSearch: '',
    recipeSort: 'custom',
    ...overrides,
  });
}

const titles = (view: ReturnType<typeof resolve>) => view.cards.map((card) => card.title);

describe('resolveVisibleRecipes', () => {
  it('shows the whole saved union under All Recipes', () => {
    const view = resolve({
      allSavedResults: [saved('1', 'Chilli'), saved('2', 'Pasta')],
    });
    expect(view.kind).toBe('all');
    expect(titles(view)).toEqual(['Chilli', 'Pasta']);
  });

  it('narrows the active collection instead of searching everything', () => {
    const view = resolve({
      singleSelectionKey: 'myRecipes',
      selectedFilterKeys: new Set(['myRecipes']),
      myRecipes: [myRecipe('Banana Bread'), myRecipe('Chilli')],
      // Present in the union but not in My Recipes — the old global search would have found it.
      allSavedResults: [saved('9', 'Banana Smoothie')],
      recipeSearch: 'banana',
    });
    expect(titles(view)).toEqual(['Banana Bread']);
  });

  it('matches on ingredients, not only titles', () => {
    const view = resolve({
      singleSelectionKey: 'myRecipes',
      selectedFilterKeys: new Set(['myRecipes']),
      myRecipes: [myRecipe('Chilli', 30, 'kidney beans'), myRecipe('Bread', 60, 'flour')],
      recipeSearch: 'kidney',
    });
    expect(titles(view)).toEqual(['Chilli']);
  });

  // The old section returned the global-search branch first, so this filter never ran.
  it('searches inside the open folder', () => {
    const view = resolve({
      singleSelectionKey: 'folder:dinners',
      selectedFilterKeys: new Set(['folder:dinners']),
      activeFolder: folder('Dinners', [
        { recipeId: 'a', title: 'Roast Chicken', image: '', isMyRecipe: true },
        { recipeId: 'b', title: 'Fish Pie', image: '', isMyRecipe: false },
      ]),
      recipeSearch: 'fish',
    });
    expect(view.kind).toBe('folder');
    expect(titles(view)).toEqual(['Fish Pie']);
  });

  it('intersects two filters', () => {
    const view = resolve({
      singleSelectionKey: null,
      selectedFilterKeys: new Set(['myRecipes', 'folder:dinners']),
      combinedFilterResults: [saved('1', 'In Both')],
    });
    expect(view.kind).toBe('combined');
    expect(titles(view)).toEqual(['In Both']);
  });

  it('sorts A-Z, quickest first, and highest rated', () => {
    const base = {
      singleSelectionKey: 'myRecipes',
      selectedFilterKeys: new Set(['myRecipes']),
      myRecipes: [myRecipe('Stew', 90), myRecipe('Ash', 20), myRecipe('Pie')],
    };

    expect(titles(resolve({ ...base, recipeSort: 'az' }))).toEqual(['Ash', 'Pie', 'Stew']);
    // Pie has no cook time, so it sorts last rather than reading as instant.
    expect(titles(resolve({ ...base, recipeSort: 'time' }))).toEqual(['Ash', 'Stew', 'Pie']);
    expect(
      titles(
        resolve({
          ...base,
          recipeSort: 'rating',
          getUserRating: (id) => (id === 'stew' ? 5 : id === 'pie' ? 3 : undefined),
        })
      )
    ).toEqual(['Stew', 'Pie', 'Ash']);
  });

  it('only allows reordering a single list in its own saved order', () => {
    const base = {
      singleSelectionKey: 'myRecipes',
      selectedFilterKeys: new Set(['myRecipes']),
      myRecipes: [myRecipe('Stew'), myRecipe('Pie')],
    };

    expect(resolve(base).reorderable).toBe(true);
    // Searching hides rows and sorting reorders for display, so a drag would save a
    // position the user can't see.
    expect(resolve({ ...base, recipeSearch: 'stew' }).reorderable).toBe(false);
    expect(resolve({ ...base, recipeSort: 'az' }).reorderable).toBe(false);
    expect(resolve({ ...base, myRecipes: [myRecipe('Stew')] }).reorderable).toBe(false);
    expect(resolve({ allSavedResults: [saved('1', 'Chilli'), saved('2', 'Pasta')] }).reorderable).toBe(false);
  });

  it('reports an empty selection rather than guessing a view', () => {
    const view = resolve({ singleSelectionKey: null, selectedFilterKeys: new Set() });
    expect(view.kind).toBe('none');
    expect(view.cards).toEqual([]);
  });

  it('shuffles deterministically per seed without dropping cards', () => {
    const allSavedResults = ['A', 'B', 'C', 'D', 'E', 'F'].map((t, i) => saved(String(i), t));
    const run = (shuffleSeed: number) => titles(resolve({ allSavedResults, recipeSort: 'shuffle', shuffleSeed }));
    expect(run(1)).toEqual(run(1));
    expect(run(1)).not.toEqual(run(2));
    expect([...run(1)].sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(resolve({ allSavedResults, recipeSort: 'shuffle' }).reorderable).toBe(false);
  });
});
