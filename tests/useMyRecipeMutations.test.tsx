// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));

import { useReorderMyRecipes } from '@/app/hooks/useMyRecipeMutations';
import { myRecipesQueryKey } from '@/app/hooks/useMyRecipesQuery';
import type { CustomRecipe } from '@/app/savedRecipes/types';
import { resetAuth, setAuth } from '@/tests/setup/authContextMock';
import { renderHookWithProviders } from '@/tests/setup/renderWithProviders';

const KEY = myRecipesQueryKey('u1', ['u1']);

const recipe = (id: string, order: number): CustomRecipe => ({
  id,
  recipeId: id,
  name: `Recipe ${id}`,
  imageUrl: '',
  steps: [],
  ingredients: [],
  order,
});

const read = (qc: { getQueryData: (k: readonly unknown[]) => unknown }) =>
  qc.getQueryData(KEY) as CustomRecipe[] | undefined;

afterEach(() => resetAuth());

describe('useReorderMyRecipes', () => {
  it('optimistically stamps index order onto the reordered recipes', async () => {
    const reorderMyRecipes = vi.fn(async () => {});
    setAuth({ reorderMyRecipes });
    const a = recipe('a', 0);
    const b = recipe('b', 1);
    const { result, queryClient } = renderHookWithProviders(() => useReorderMyRecipes(), {
      seed: [[KEY, [a, b]]],
    });

    await act(async () => {
      result.current.mutate([b, a]);
    });

    await waitFor(() => {
      const cached = read(queryClient);
      expect(cached?.find((r) => r.id === 'b')?.order).toBe(0);
      expect(cached?.find((r) => r.id === 'a')?.order).toBe(1);
    });
    expect(reorderMyRecipes).toHaveBeenCalledWith(['b', 'a']);
  });

  it('rolls the order back to the snapshot when the persist call rejects', async () => {
    setAuth({ reorderMyRecipes: vi.fn(async () => { throw new Error('firestore down'); }) });
    const a = recipe('a', 0);
    const b = recipe('b', 1);
    const { result, queryClient } = renderHookWithProviders(() => useReorderMyRecipes(), {
      seed: [[KEY, [a, b]]],
    });

    await act(async () => {
      result.current.mutate([b, a]);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    const cached = read(queryClient);
    expect(cached?.find((r) => r.id === 'a')?.order).toBe(0);
    expect(cached?.find((r) => r.id === 'b')?.order).toBe(1);
  });
});
