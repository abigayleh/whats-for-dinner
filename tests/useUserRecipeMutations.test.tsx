// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
vi.mock('@/app/auth/userRecipesWrite', () => ({
  writeUserRecipe: vi.fn(async () => {}),
  userRecipeDocId: (userId: string, recipeId: string) => `${userId}_${recipeId}`,
}));

import { writeUserRecipe } from '@/app/auth/userRecipesWrite';
import { useToggleFavorite } from '@/app/hooks/useUserRecipeMutations';
import { userRecipesQueryKey, type UserRecipeDoc } from '@/app/auth/userRecipesCache';
import { resetAuth } from '@/tests/setup/authContextMock';
import { renderHookWithProviders } from '@/tests/setup/renderWithProviders';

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

afterEach(() => {
  resetAuth();
  writeMock.mockReset();
  writeMock.mockResolvedValue(undefined as never);
});

describe('useToggleFavorite optimistic cache', () => {
  it('optimistically favorites the recipe in the shared cache', async () => {
    const { result, queryClient } = renderHookWithProviders(() => useToggleFavorite(), {
      seed: [[KEY, [doc()]]],
    });

    await act(async () => {
      result.current.mutate({ recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => {
      const cached = queryClient.getQueryData<UserRecipeDoc[]>(KEY);
      expect(cached?.find((d) => d.recipeId === 'r1')?.favorite).toBe(true);
    });
    expect(writeMock).toHaveBeenCalledWith('r1', 'favorite', undefined, { isMyRecipe: false });
  });

  it('rolls the cache back to the snapshot when the write fails', async () => {
    writeMock.mockRejectedValueOnce(new Error('firestore down'));
    const before = [doc({ favorite: true, favoriteOrder: 1 })];
    const { result, queryClient } = renderHookWithProviders(() => useToggleFavorite(), {
      seed: [[KEY, before]],
    });

    await act(async () => {
      result.current.mutate({ recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    // Toggling off then rolling back must restore the original favorited doc.
    const cached = queryClient.getQueryData<UserRecipeDoc[]>(KEY);
    expect(cached?.[0].favorite).toBe(true);
  });
});