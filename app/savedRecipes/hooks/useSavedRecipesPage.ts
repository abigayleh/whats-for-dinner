"use client";

import { useMemo, useState } from 'react';
import { useAuth } from '../../AuthContext';
import { useToast } from '../../ToastContext';
import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
} from '../types';
import type { SavedRecipesHookResult } from './types';
import { buildUserRatingMap, userRatingKey } from '../utils';
import { ALL_KEY, useRecipeBrowser } from '../../components/recipeBrowser/useRecipeBrowser';
import { useSavedRecipesData } from './useSavedRecipesData';
import { useReorderFavorites, useReorderWantToTry } from '../../hooks/useUserRecipeMutations';
import { useReorderMyRecipes } from '../../hooks/useMyRecipeMutations';
import {
  useAddRecipeToFolder,
  useRemoveRecipeFromFolder,
  useReorderFolderRecipes,
  useReorderUserFolders,
} from '../../hooks/useUserFolderMutations';

export function useSavedRecipesPage(): SavedRecipesHookResult {
  const { user, createUserFolder, updateUserFolderName, deleteUserFolder, deleteMyRecipe } = useAuth();
  const { showToast } = useToast();

  const { savedRecipes, wantToTry, myRecipes, folders, userRecipeDocs, isLoading } = useSavedRecipesData();

  const [deletingRecipeId, setDeletingRecipeId] = useState<string | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [recipePendingDelete, setRecipePendingDelete] = useState<CustomRecipe | null>(null);
  const [isFolderEditOpen, setIsFolderEditOpen] = useState(false);
  const [isFolderDeleteOpen, setIsFolderDeleteOpen] = useState(false);
  const [folderPendingAction, setFolderPendingAction] = useState<FolderWithResolvedRecipes | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [isSavingFolderEdit, setIsSavingFolderEdit] = useState(false);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [createFolderParentId, setCreateFolderParentId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [isRecipeFolderModalOpen, setIsRecipeFolderModalOpen] = useState(false);
  const [folderTargetRecipeId, setFolderTargetRecipeId] = useState('');
  const [savingRecipeFolderId, setSavingRecipeFolderId] = useState<string | null>(null);
  const [removingFolderRecipeKey, setRemovingFolderRecipeKey] = useState<string | null>(null);

  // Filter persistence: the selection is stored per-uid so it survives navigating away.
  const getFilterCacheKey = () => (user?.uid ? `savedRecipesFilters:${user.uid}` : null);

  const {
    folderSearch,
    setFolderSearch,
    recipeSearch,
    setRecipeSearch,
    folderSort,
    setFolderSort,
    selectedFilterKeys,
    setSelectedFilterKeys,
    toggleFilterKey,
    singleSelectionKey,
    visibleFolders,
    activeFolder,
    activeTopFolder,
    activeSubfolders,
    allSavedResults,
    combinedFilterResults,
  } = useRecipeBrowser({
    myRecipes,
    savedRecipes,
    wantToTry,
    folders,
    persistenceIdentity: user?.uid ?? null,
    resolveInitialSelection: () => {
      if (typeof window === 'undefined') return null;
      const cacheKey = getFilterCacheKey();
      if (!cacheKey) return null;
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        try {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed)) return parsed as string[];
        } catch {
          // Ignore malformed cache and fall through to the All default below.
        }
      }
      return [ALL_KEY];
    },
    onSelectionPersist: (keys) => {
      if (typeof window === 'undefined') return;
      const cacheKey = getFilterCacheKey();
      if (!cacheKey) return;
      if (keys.length > 0) sessionStorage.setItem(cacheKey, JSON.stringify(keys));
      else sessionStorage.removeItem(cacheKey);
    },
  });

  const reorderUserFoldersMutation = useReorderUserFolders();
  const reorderMyRecipesMutation = useReorderMyRecipes();
  const reorderFavoritesMutation = useReorderFavorites();
  const reorderWantToTryMutation = useReorderWantToTry();
  const reorderFolderRecipesMutation = useReorderFolderRecipes();
  const addRecipeToFolderMutation = useAddRecipeToFolder();
  const removeRecipeFromFolderMutation = useRemoveRecipeFromFolder();

  const createFolderParentName = createFolderParentId
    ? folders.find((folder) => folder.id === createFolderParentId)?.name || null
    : null;

  // Deleting a parent takes its subfolders with it — the confirm modal says how many.
  const subfolderCountForPendingDelete = folderPendingAction?.id
    ? folders.filter((folder) => folder.parentId === folderPendingAction.id).length
    : 0;

  const reorderFolders = async (nextOrder: FolderWithResolvedRecipes[]) => {
    try {
      await reorderUserFoldersMutation.mutateAsync(nextOrder.map((folder) => String(folder.id || '')));
    } catch (error) {
      console.error('Error reordering folders:', error);
      showToast('Could not save folder order. Please try again.');
    }
  };

  const reorderMyRecipesList = async (nextOrder: CustomRecipe[]) => {
    try {
      await reorderMyRecipesMutation.mutateAsync(nextOrder);
    } catch (error) {
      console.error('Error reordering my recipes:', error);
      showToast('Could not save the new order. Please try again.');
    }
  };

  const reorderFavoritesList = async (nextOrder: Recipe[]) => {
    try {
      await reorderFavoritesMutation.mutateAsync(nextOrder);
    } catch (error) {
      console.error('Error reordering favorites:', error);
      showToast('Could not save the new order. Please try again.');
    }
  };

  const reorderWantToTryList = async (nextOrder: Recipe[]) => {
    try {
      await reorderWantToTryMutation.mutateAsync(nextOrder);
    } catch (error) {
      console.error('Error reordering want to try:', error);
      showToast('Could not save the new order. Please try again.');
    }
  };

  const reorderActiveFolderRecipes = async (nextOrder: ResolvedFolderRecipe[]) => {
    if (!activeFolder?.id) return;
    const orderedRecipeRefs = nextOrder.map((recipe) => ({
      recipeId: recipe.recipeId,
      isMyRecipe: recipe.isMyRecipe,
    }));

    try {
      await reorderFolderRecipesMutation.mutateAsync({ folderId: activeFolder.id, orderedRecipeRefs });
    } catch (error) {
      console.error('Error reordering folder recipes:', error);
      showToast('Could not save the new order. Please try again.');
    }
  };

  const openDeleteModal = (recipe: CustomRecipe) => {
    setRecipePendingDelete(recipe);
    setIsDeleteOpen(true);
  };

  const closeDeleteModal = () => {
    if (deletingRecipeId) return;
    setIsDeleteOpen(false);
    setRecipePendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    const currentRecipeId = recipePendingDelete?.recipeId || recipePendingDelete?.id;
    if (!currentRecipeId) return;

    setDeletingRecipeId(currentRecipeId);
    try {
      // deleteMyRecipe invalidates myRecipes/userRecipes/userFolders itself, so the derived
      // lists above pick up the removal on their own — no local state to splice here.
      await deleteMyRecipe(currentRecipeId);
      setIsDeleteOpen(false);
      setRecipePendingDelete(null);
    } catch (error) {
      console.error('Error deleting recipe:', error);
      showToast('Could not delete recipe. Please try again.');
    } finally {
      setDeletingRecipeId(null);
    }
  };

  const openFolderEditModal = (folder: FolderWithResolvedRecipes) => {
    setFolderPendingAction(folder);
    setFolderNameInput(folder.name);
    setIsFolderEditOpen(true);
  };

  const closeFolderEditModal = () => {
    if (isSavingFolderEdit) return;
    setIsFolderEditOpen(false);
    setFolderPendingAction(null);
    setFolderNameInput('');
  };

  const handleConfirmFolderEdit = async () => {
    if (!folderPendingAction?.id) return;

    const nextName = folderNameInput.trim();
    if (!nextName || nextName === folderPendingAction.name) {
      closeFolderEditModal();
      return;
    }

    setIsSavingFolderEdit(true);
    try {
      await updateUserFolderName(folderPendingAction.id, nextName);
      setIsFolderEditOpen(false);
      setFolderPendingAction(null);
      setFolderNameInput('');
    } catch (error) {
      console.error('Error renaming folder:', error);
      showToast('Could not rename folder. Please try again.');
    } finally {
      setIsSavingFolderEdit(false);
    }
  };

  const openFolderDeleteModal = (folder: FolderWithResolvedRecipes) => {
    setFolderPendingAction(folder);
    setIsFolderDeleteOpen(true);
  };

  const closeFolderDeleteModal = () => {
    if (isDeletingFolder) return;
    setIsFolderDeleteOpen(false);
    setFolderPendingAction(null);
  };

  const handleConfirmFolderDelete = async () => {
    if (!folderPendingAction?.id) return;

    setIsDeletingFolder(true);
    try {
      // Deleting a parent cascades to its subfolders, so drop every returned id's filter key.
      const deletedIds = new Set<string>(await deleteUserFolder(folderPendingAction.id));
      const deletedFolderKeys = new Set(
        folders
          .filter((item) => item.id && deletedIds.has(item.id))
          .map((item) => `folder:${item.id || item.name}`)
      );
      setSelectedFilterKeys((prev) => {
        const next = new Set(Array.from(prev).filter((key) => !deletedFolderKeys.has(key)));
        return next.size === prev.size ? prev : next;
      });
      setIsFolderDeleteOpen(false);
      setFolderPendingAction(null);
    } catch (error) {
      console.error('Error deleting folder:', error);
      showToast('Could not delete folder. Please try again.');
    } finally {
      setIsDeletingFolder(false);
    }
  };

  // Pass a parent id to create a subfolder under it; omit it for a top-level folder.
  const openCreateFolderModal = (parentId?: string) => {
    setCreateFolderParentId(parentId || null);
    setIsCreateFolderOpen(true);
  };

  const closeCreateFolderModal = () => {
    if (isCreatingFolder) return;
    setIsCreateFolderOpen(false);
    setCreateFolderParentId(null);
    setNewFolderName('');
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;

    setIsCreatingFolder(true);
    try {
      await createUserFolder(name, createFolderParentId || undefined);
      setIsCreateFolderOpen(false);
      setCreateFolderParentId(null);
      setNewFolderName('');
    } catch (error) {
      console.error('Error creating folder:', error);
      showToast('Could not create folder. Please try again.');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const openRecipeFolderModal = (recipeId: string) => {
    setFolderTargetRecipeId(recipeId);
    setIsRecipeFolderModalOpen(true);
  };

  const closeRecipeFolderModal = () => {
    if (savingRecipeFolderId) return;
    setIsRecipeFolderModalOpen(false);
    setFolderTargetRecipeId('');
  };

  const handleSaveMyRecipeToFolder = async (folderId?: string) => {
    if (!folderId || !folderTargetRecipeId) return;

    setSavingRecipeFolderId(folderId);
    try {
      const result = await addRecipeToFolderMutation.mutateAsync({
        folderId,
        recipeId: folderTargetRecipeId,
        isMyRecipe: true,
      });

      if (result?.alreadyExists) {
        showToast('Recipe is already in this folder.');
        return;
      }

      setIsRecipeFolderModalOpen(false);
      setFolderTargetRecipeId('');
    } catch (error) {
      console.error('Error saving recipe to folder:', error);
      showToast('Could not save recipe to folder. Please try again.');
    } finally {
      setSavingRecipeFolderId(null);
    }
  };

  const handleRemoveFolderRecipe = async (folder: FolderWithResolvedRecipes, recipe: ResolvedFolderRecipe) => {
    if (!folder.id) return;

    const itemKey = `${folder.id}:${recipe.recipeId}:${recipe.isMyRecipe ? 'mine' : 'ext'}`;
    setRemovingFolderRecipeKey(itemKey);
    try {
      await removeRecipeFromFolderMutation.mutateAsync({
        folderId: folder.id,
        recipeId: recipe.recipeId,
        isMyRecipe: recipe.isMyRecipe,
      });
    } catch (error) {
      console.error('Error removing recipe from folder:', error);
      showToast('Could not remove recipe from folder. Please try again.');
    } finally {
      setRemovingFolderRecipeKey(null);
    }
  };

  // Derived, not stored: `user` can still be null on the very first render, which would
  // resolve every rating as a family member's instead of your own.
  const ratings = useMemo(() => buildUserRatingMap(userRecipeDocs, user?.uid), [userRecipeDocs, user?.uid]);

  const getUserRating = (recipeId: string | number, isMyRecipe?: boolean) =>
    ratings[userRatingKey(recipeId, isMyRecipe)];

  return {
    savedRecipes,
    wantToTry,
    myRecipes,
    folders,
    getUserRating,
    loading: isLoading,
    deletingRecipeId,
    isDeleteOpen,
    recipePendingDelete,
    isFolderEditOpen,
    isFolderDeleteOpen,
    folderPendingAction,
    folderNameInput,
    isSavingFolderEdit,
    isDeletingFolder,
    isCreateFolderOpen,
    newFolderName,
    isCreatingFolder,
    isRecipeFolderModalOpen,
    folderTargetRecipeId,
    savingRecipeFolderId,
    removingFolderRecipeKey,
    selectedFilterKeys,
    combinedFilterResults,
    allSavedResults,
    folderSearch,
    recipeSearch,
    setRecipeSearch,
    folderSort,
    visibleFolders,
    singleSelectionKey,
    activeFolder,
    activeTopFolder,
    activeSubfolders,
    createFolderParentName,
    subfolderCountForPendingDelete,
    setFolderSearch,
    setFolderSort,
    toggleFilterKey,
    openCreateFolderModal,
    openDeleteModal,
    closeDeleteModal,
    handleConfirmDelete,
    openFolderEditModal,
    closeFolderEditModal,
    setFolderNameInput,
    handleConfirmFolderEdit,
    openFolderDeleteModal,
    closeFolderDeleteModal,
    handleConfirmFolderDelete,
    closeCreateFolderModal,
    setNewFolderName,
    handleCreateFolder,
    openRecipeFolderModal,
    closeRecipeFolderModal,
    handleSaveMyRecipeToFolder,
    handleRemoveFolderRecipe,
    reorderFolders,
    reorderMyRecipesList,
    reorderFavoritesList,
    reorderWantToTryList,
    reorderActiveFolderRecipes,
  };
}
