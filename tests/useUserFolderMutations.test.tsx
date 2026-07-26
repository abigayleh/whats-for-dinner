// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));

import {
  useAddRecipeToFolder,
  useRemoveRecipeFromFolder,
  useReorderFolderRecipes,
  useReorderUserFolders,
} from '@/app/hooks/useUserFolderMutations';
import { userFoldersQueryKey } from '@/app/hooks/useUserFoldersQuery';
import type { UserFolder } from '@/app/savedRecipes/types';
import { resetAuth, setAuth } from '@/tests/setup/authContextMock';
import { renderHookWithProviders } from '@/tests/setup/renderWithProviders';

const KEY = userFoldersQueryKey('u1', ['u1']);

const folder = (over: Partial<UserFolder> = {}): UserFolder => ({
  id: 'f1',
  name: 'Dinners',
  userId: 'u1',
  recipes: [],
  order: 0,
  ...over,
});

const read = (qc: { getQueryData: (k: readonly unknown[]) => unknown }) =>
  qc.getQueryData(KEY) as UserFolder[] | undefined;

afterEach(() => resetAuth());

describe('useAddRecipeToFolder', () => {
  it('optimistically appends the recipe ref to the folder in the cache', async () => {
    const { result, queryClient } = renderHookWithProviders(() => useAddRecipeToFolder(), {
      seed: [[KEY, [folder()]]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => {
      expect(read(queryClient)?.[0].recipes).toEqual([{ recipeId: 'r1', isMyRecipe: false }]);
    });
  });

  it('does not double-add a recipe already in the folder', async () => {
    const { result, queryClient } = renderHookWithProviders(() => useAddRecipeToFolder(), {
      seed: [[KEY, [folder({ recipes: [{ recipeId: 'r1', isMyRecipe: false }] })]]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(read(queryClient)?.[0].recipes).toHaveLength(1);
  });

  it('rolls back to the snapshot when the persist call rejects', async () => {
    setAuth({ addRecipeToFolder: vi.fn(async () => { throw new Error('firestore down'); }) });
    const { result, queryClient } = renderHookWithProviders(() => useAddRecipeToFolder(), {
      seed: [[KEY, [folder()]]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(read(queryClient)?.[0].recipes).toEqual([]);
  });
});

describe('useRemoveRecipeFromFolder', () => {
  it('optimistically drops the matching ref from the folder', async () => {
    const { result, queryClient } = renderHookWithProviders(() => useRemoveRecipeFromFolder(), {
      seed: [[KEY, [folder({ recipes: [
        { recipeId: 'r1', isMyRecipe: false },
        { recipeId: 'r2', isMyRecipe: true },
      ] })]]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => {
      expect(read(queryClient)?.[0].recipes).toEqual([{ recipeId: 'r2', isMyRecipe: true }]);
    });
  });

  it('rolls back to the snapshot when the persist call rejects', async () => {
    setAuth({ removeRecipeFromFolder: vi.fn(async () => { throw new Error('boom'); }) });
    const before = [folder({ recipes: [{ recipeId: 'r1', isMyRecipe: false }] })];
    const { result, queryClient } = renderHookWithProviders(() => useRemoveRecipeFromFolder(), {
      seed: [[KEY, before]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', recipeId: 'r1', isMyRecipe: false });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(read(queryClient)?.[0].recipes).toEqual([{ recipeId: 'r1', isMyRecipe: false }]);
  });
});

describe('useReorderFolderRecipes', () => {
  it('replaces the folder recipe list with the passed order', async () => {
    const a = { recipeId: 'a', isMyRecipe: false };
    const b = { recipeId: 'b', isMyRecipe: false };
    const { result, queryClient } = renderHookWithProviders(() => useReorderFolderRecipes(), {
      seed: [[KEY, [folder({ recipes: [a, b] })]]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', orderedRecipeRefs: [b, a] });
    });

    await waitFor(() => expect(read(queryClient)?.[0].recipes).toEqual([b, a]));
  });

  it('rolls back the order when the persist call rejects', async () => {
    setAuth({ reorderFolderRecipes: vi.fn(async () => { throw new Error('nope'); }) });
    const a = { recipeId: 'a', isMyRecipe: false };
    const b = { recipeId: 'b', isMyRecipe: false };
    const { result, queryClient } = renderHookWithProviders(() => useReorderFolderRecipes(), {
      seed: [[KEY, [folder({ recipes: [a, b] })]]],
    });

    await act(async () => {
      result.current.mutate({ folderId: 'f1', orderedRecipeRefs: [b, a] });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(read(queryClient)?.[0].recipes).toEqual([a, b]);
  });
});

describe('useReorderUserFolders', () => {
  it('stamps sequential order onto the folders in the passed id order', async () => {
    const { result, queryClient } = renderHookWithProviders(() => useReorderUserFolders(), {
      seed: [[KEY, [folder({ id: 'f1', order: 0 }), folder({ id: 'f2', order: 1 })]]],
    });

    await act(async () => {
      result.current.mutate(['f2', 'f1']);
    });

    await waitFor(() => {
      const cached = read(queryClient);
      expect(cached?.find((f) => f.id === 'f2')?.order).toBe(0);
      expect(cached?.find((f) => f.id === 'f1')?.order).toBe(1);
    });
  });

  it('rolls back the stamped order when the persist call rejects', async () => {
    setAuth({ reorderUserFolders: vi.fn(async () => { throw new Error('fail'); }) });
    const { result, queryClient } = renderHookWithProviders(() => useReorderUserFolders(), {
      seed: [[KEY, [folder({ id: 'f1', order: 0 }), folder({ id: 'f2', order: 1 })]]],
    });

    await act(async () => {
      result.current.mutate(['f2', 'f1']);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    const cached = read(queryClient);
    expect(cached?.find((f) => f.id === 'f1')?.order).toBe(0);
    expect(cached?.find((f) => f.id === 'f2')?.order).toBe(1);
  });
});
