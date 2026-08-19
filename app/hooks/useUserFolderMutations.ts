'use client';

import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import { normalizeUserIdList } from '../auth/userRecipesCache';
import { userFoldersQueryKey } from './useUserFoldersQuery';
import type { FolderRecipeRef, UserFolder } from '../savedRecipes/types';
import { captureError } from '../lib/captureError';

function useFoldersQueryKey() {
  const { user, familyUserIds } = useAuth();
  const userId = user?.uid ?? '';
  return useMemo(
    () => userFoldersQueryKey(userId, normalizeUserIdList(userId, familyUserIds)),
    [userId, familyUserIds]
  );
}

const matchesRef = (ref: FolderRecipeRef, recipeId: string, isMyRecipe: boolean) =>
  String(ref.recipeId) === recipeId && Boolean(ref.isMyRecipe) === Boolean(isMyRecipe);

function patchFolder(
  folders: UserFolder[] | undefined,
  folderId: string,
  patch: (folder: UserFolder) => UserFolder
): UserFolder[] {
  return (folders ?? []).map((folder) => (folder.id === folderId ? patch(folder) : folder));
}

type FolderRecipeVars = { folderId: string; recipeId: string; isMyRecipe: boolean };

// Optimistic add: skips the patch if the recipe is already in the folder, mirroring the
// dedupe addRecipeToFolder itself does, so a duplicate click can't double-add locally.
export function useAddRecipeToFolder() {
  const queryClient = useQueryClient();
  const { addRecipeToFolder } = useAuth();
  const queryKey = useFoldersQueryKey();

  return useMutation({
    mutationFn: async ({ folderId, recipeId, isMyRecipe }: FolderRecipeVars): Promise<{ alreadyExists: boolean }> =>
      addRecipeToFolder(folderId, { recipeId, isMyRecipe }),
    onMutate: async ({ folderId, recipeId, isMyRecipe }: FolderRecipeVars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<UserFolder[]>(queryKey);
      queryClient.setQueryData<UserFolder[]>(queryKey, (old) =>
        patchFolder(old, folderId, (folder) => {
          const recipes = Array.isArray(folder.recipes) ? folder.recipes : [];
          if (recipes.some((ref) => matchesRef(ref, recipeId, isMyRecipe))) return folder;
          return { ...folder, recipes: [...recipes, { recipeId, isMyRecipe }] };
        })
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useAddRecipeToFolder' });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['userFolders'] }),
  });
}

export function useRemoveRecipeFromFolder() {
  const queryClient = useQueryClient();
  const { removeRecipeFromFolder } = useAuth();
  const queryKey = useFoldersQueryKey();

  return useMutation({
    mutationFn: ({ folderId, recipeId, isMyRecipe }: FolderRecipeVars) =>
      removeRecipeFromFolder(folderId, { recipeId, isMyRecipe }),
    onMutate: async ({ folderId, recipeId, isMyRecipe }: FolderRecipeVars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<UserFolder[]>(queryKey);
      queryClient.setQueryData<UserFolder[]>(queryKey, (old) =>
        patchFolder(old, folderId, (folder) => ({
          ...folder,
          recipes: (folder.recipes ?? []).filter((ref) => !matchesRef(ref, recipeId, isMyRecipe)),
        }))
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useRemoveRecipeFromFolder' });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['userFolders'] }),
  });
}

type ReorderFolderRecipesVars = { folderId: string; orderedRecipeRefs: FolderRecipeRef[] };

export function useReorderFolderRecipes() {
  const queryClient = useQueryClient();
  const { reorderFolderRecipes } = useAuth();
  const queryKey = useFoldersQueryKey();

  return useMutation({
    mutationFn: ({ folderId, orderedRecipeRefs }: ReorderFolderRecipesVars) =>
      reorderFolderRecipes(folderId, orderedRecipeRefs),
    onMutate: async ({ folderId, orderedRecipeRefs }: ReorderFolderRecipesVars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<UserFolder[]>(queryKey);
      queryClient.setQueryData<UserFolder[]>(queryKey, (old) =>
        patchFolder(old, folderId, (folder) => ({ ...folder, recipes: orderedRecipeRefs }))
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useReorderFolderRecipes' });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['userFolders'] }),
  });
}

// Stamps sequential `order` on every folder id in the given order — mirrors reorderUserFolders'
// Firestore batch write, so a drag shows immediately instead of waiting for the invalidated query.
export function useReorderUserFolders() {
  const queryClient = useQueryClient();
  const { reorderUserFolders } = useAuth();
  const queryKey = useFoldersQueryKey();

  return useMutation({
    mutationFn: (orderedFolderIds: string[]) => reorderUserFolders(orderedFolderIds),
    onMutate: async (orderedFolderIds: string[]) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<UserFolder[]>(queryKey);
      const orderByFolderId = new Map(orderedFolderIds.map((id, index) => [id, index]));
      queryClient.setQueryData<UserFolder[]>(queryKey, (old) =>
        (old ?? []).map((folder) =>
          folder.id && orderByFolderId.has(folder.id) ? { ...folder, order: orderByFolderId.get(folder.id) } : folder
        )
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      captureError(error, { op: 'useReorderUserFolders' });
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['userFolders'] }),
  });
}
