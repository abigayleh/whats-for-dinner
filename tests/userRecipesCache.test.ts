import { describe, expect, it } from 'vitest';
import {
  applyUserRecipeToggleToList,
  computeNextUserRecipe,
  isUserRecipeDocEmpty,
  normalizeUserIdList,
  sameUserRecipe,
  userRecipesQueryKey,
  type UserRecipeDoc,
} from '@/app/auth/userRecipesCache';

const base = (over: Partial<UserRecipeDoc> = {}): UserRecipeDoc => ({
  userId: 'u1',
  recipeId: 'r1',
  isMyRecipe: false,
  favorite: false,
  wantToTry: false,
  rating: null,
  notes: null,
  favoriteOrder: null,
  wantToTryOrder: null,
  ...over,
});

describe('normalizeUserIdList', () => {
  it('puts the current user first, then dedupes and trims the family', () => {
    expect(normalizeUserIdList('u1', ['u2', 'u1', ' u3 '])).toEqual(['u1', 'u2', 'u3']);
  });

  it('drops empty/nullish ids and tolerates a non-array family', () => {
    expect(normalizeUserIdList('u1', null)).toEqual(['u1']);
    expect(normalizeUserIdList('', ['', '  '])).toEqual([]);
  });
});

describe('userRecipesQueryKey', () => {
  it('matches the shape the query and mutations both hash', () => {
    expect(userRecipesQueryKey('u1', ['u1', 'u2'])).toEqual([
      'userRecipes',
      { userId: 'u1', familyUserIds: ['u1', 'u2'] },
    ]);
  });
});

describe('sameUserRecipe', () => {
  it('matches across a numeric vs string id and a missing flag', () => {
    expect(sameUserRecipe(656481, false, '656481', false)).toBe(true);
    expect(sameUserRecipe('r1', undefined, 'r1', false)).toBe(true);
    expect(sameUserRecipe('r1', true, 'r1', false)).toBe(false);
  });
});

describe('isUserRecipeDocEmpty', () => {
  it('is empty only when favorite/wantToTry/rating/notes are all falsy', () => {
    expect(isUserRecipeDocEmpty({ favorite: false, wantToTry: false, rating: null, notes: '  ' })).toBe(true);
    expect(isUserRecipeDocEmpty({ favorite: true, wantToTry: false, rating: null, notes: null })).toBe(false);
    expect(isUserRecipeDocEmpty({ favorite: false, wantToTry: false, rating: 3, notes: null })).toBe(false);
    expect(isUserRecipeDocEmpty({ favorite: false, wantToTry: false, rating: null, notes: 'x' })).toBe(false);
  });
});

describe('computeNextUserRecipe', () => {
  const write = { userId: 'u1', recipeId: 'r1', isMyRecipe: false };

  it('turning favorite on stamps an order and preserves other fields', () => {
    const next = computeNextUserRecipe(base({ notes: 'keep', rating: 4 }), {
      ...write,
      recipeType: 'favorite',
    });
    expect(next.favorite).toBe(true);
    expect(typeof next.favoriteOrder).toBe('number');
    expect(next.notes).toBe('keep');
    expect(next.rating).toBe(4);
  });

  it('turning favorite off clears the flag but keeps the existing order value', () => {
    const next = computeNextUserRecipe(base({ favorite: true, favoriteOrder: 7 }), {
      ...write,
      recipeType: 'favorite',
    });
    expect(next.favorite).toBe(false);
    expect(next.favoriteOrder).toBe(7);
  });

  it('a rating write only changes rating, leaving both list flags untouched', () => {
    const next = computeNextUserRecipe(base({ wantToTry: true }), {
      ...write,
      recipeType: 'rating',
      ratingValue: 5,
    });
    expect(next.rating).toBe(5);
    expect(next.wantToTry).toBe(true);
    expect(next.favorite).toBe(false);
  });
});

describe('applyUserRecipeToggleToList', () => {
  const write = { userId: 'u1', recipeId: 'r1', isMyRecipe: false, recipeType: 'favorite' as const };

  it('appends a new doc when the recipe has none yet', () => {
    const next = applyUserRecipeToggleToList([], write);
    expect(next).toHaveLength(1);
    expect(next[0].favorite).toBe(true);
  });

  it('drops the doc when the toggle leaves it empty', () => {
    const existing = base({ favorite: true, favoriteOrder: 1 });
    const next = applyUserRecipeToggleToList([existing], write);
    expect(next).toHaveLength(0);
  });

  it('keeps the existing doc id when upserting in place', () => {
    const existing = base({ id: 'doc1', wantToTry: true });
    const next = applyUserRecipeToggleToList([existing], write);
    expect(next[0].id).toBe('doc1');
    expect(next[0].favorite).toBe(true);
    expect(next[0].wantToTry).toBe(true);
  });

  it('does not mutate the input array', () => {
    const list = [base({ favorite: true })];
    const copy = [...list];
    applyUserRecipeToggleToList(list, write);
    expect(list).toEqual(copy);
  });
});