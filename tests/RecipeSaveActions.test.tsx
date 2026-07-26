// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
vi.mock('@/app/auth/userRecipesWrite', () => ({
  writeUserRecipe: vi.fn(async () => {}),
  userRecipeDocId: (userId: string, recipeId: string) => `${userId}_${recipeId}`,
}));

import RecipeSaveActions from '@/components/RecipeRating/RecipeSaveActions';
import { writeUserRecipe } from '@/app/auth/userRecipesWrite';
import { userRecipesQueryKey, type UserRecipeDoc } from '@/app/auth/userRecipesCache';
import { resetAuth, setAuth } from '@/tests/setup/authContextMock';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

const KEY = userRecipesQueryKey('u1', ['u1']);
const writeMock = vi.mocked(writeUserRecipe);

const doc = (over: Partial<UserRecipeDoc> = {}): UserRecipeDoc => ({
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

// First IconButton in the group is Save-to-favorites (the heart).
const favoriteButton = () => screen.getAllByRole('button')[0];

afterEach(() => {
  resetAuth();
  writeMock.mockReset();
  writeMock.mockResolvedValue(undefined as never);
});

describe('RecipeSaveActions', () => {
  it('reflects the favorited state from the shared cache', () => {
    renderWithProviders(<RecipeSaveActions recipeId="r1" />, {
      seed: [[KEY, [doc({ favorite: true })]]],
    });
    expect(favoriteButton()).toHaveStyle({ color: 'var(--danger)' });
  });

  it('optimistically flips favorite on click and persists the write', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RecipeSaveActions recipeId="r1" />, {
      seed: [[KEY, [doc({ favorite: false })]]],
    });

    expect(favoriteButton()).toHaveStyle({ color: 'var(--muted-soft)' });
    await user.click(favoriteButton());

    await waitFor(() => expect(favoriteButton()).toHaveStyle({ color: 'var(--danger)' }));
    expect(writeMock).toHaveBeenCalledWith('r1', 'favorite', undefined, { isMyRecipe: false });
  });

  it('disables the actions when no user is signed in', () => {
    setAuth({ user: null });
    renderWithProviders(<RecipeSaveActions recipeId="r1" />, { seed: [[KEY, []]] });
    expect(favoriteButton()).toBeDisabled();
  });
});