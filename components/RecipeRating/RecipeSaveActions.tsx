'use client';

import { useState, useEffect } from 'react';
import { IconButton, Tooltip, Modal } from '@mui/material';
import { Check, Favorite, FolderOpen } from '@mui/icons-material';
import { useAuth } from '../../app/AuthContext';
import type { RecipeRatingProps, UserFolder } from './types';
import styles from './styles.module.scss';

const stopCardNavigation = (event: React.MouseEvent<HTMLElement>) => {
  event.preventDefault();
  event.stopPropagation();
};

interface RecipeSaveActionsProps extends Pick<RecipeRatingProps, 'recipeId' | 'isMyRecipe'> {
  onFavoriteChange?: (recipeId: string, isFavorite: boolean) => void;
  onWantToTryChange?: (recipeId: string, isWantToTry: boolean) => void;
  onFolderChange?: (folderId: string, recipeId: string, isMyRecipe: boolean, added: boolean) => void;
}

export default function RecipeSaveActions({
  recipeId,
  isMyRecipe = false,
  onFavoriteChange,
  onWantToTryChange,
  onFolderChange,
}: RecipeSaveActionsProps) {
  const [liked, setLiked] = useState(false);
  const [wantToTry, setWantToTry] = useState(false);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folders, setFolders] = useState<UserFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [savingFolderId, setSavingFolderId] = useState<string | null>(null);

  const {
    user,
    addRecipeToUser,
    getUserRecipeById,
    getUserFolders,
    addRecipeToFolder,
    removeRecipeFromFolder,
  } = useAuth();
  const actionsDisabled = !user;

  // Same normalization as addRecipeToFolder/removeRecipeFromFolder — the pair is what
  // identifies a recipe, so a numeric id or a missing flag must not read as a miss.
  const matchesRecipe = (ref: UserFolder['recipes'][number]) =>
    String(ref.recipeId) === String(recipeId) && Boolean(ref.isMyRecipe) === Boolean(isMyRecipe);

  const isRecipeInFolder = (folder: UserFolder) => (folder.recipes ?? []).some(matchesRecipe);

  const clearSavedRecipesCache = () => {
    if (typeof window !== 'undefined' && user?.uid) {
      sessionStorage.removeItem(`savedRecipesCache:${user.uid}`);
    }
  };

  const handleLike = async () => {
    const nextLiked = !liked;
    setLiked(nextLiked);
    clearSavedRecipesCache();
    onFavoriteChange?.(recipeId, nextLiked);

    try {
      await addRecipeToUser(recipeId, 'favorite', undefined, { isMyRecipe });
    } catch (error) {
      console.error('Error updating favorite:', error);
      setLiked(!nextLiked);
      onFavoriteChange?.(recipeId, !nextLiked);
    }
  };

  const handleWantToTry = async () => {
    const nextWantToTry = !wantToTry;
    setWantToTry(nextWantToTry);
    clearSavedRecipesCache();
    onWantToTryChange?.(recipeId, nextWantToTry);

    try {
      await addRecipeToUser(recipeId, 'wantToTry', undefined, { isMyRecipe });
    } catch (error) {
      console.error('Error updating want to try:', error);
      setWantToTry(!nextWantToTry);
      onWantToTryChange?.(recipeId, !nextWantToTry);
    }
  };

  const openFolderModal = async () => {
    if (!user) return;

    setIsFolderModalOpen(true);
    setLoadingFolders(true);
    try {
      const data = await getUserFolders();
      setFolders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error loading folders:', error);
      setFolders([]);
    } finally {
      setLoadingFolders(false);
    }
  };

  const closeFolderModal = () => {
    if (savingFolderId) return;
    setIsFolderModalOpen(false);
  };

  const handleToggleFolder = async (folder: UserFolder) => {
    const folderId = folder.id;
    if (!folderId || savingFolderId) return;

    const wasInFolder = isRecipeInFolder(folder);
    setSavingFolderId(folderId);
    try {
      if (wasInFolder) {
        await removeRecipeFromFolder(folderId, { recipeId, isMyRecipe });
      } else {
        await addRecipeToFolder(folderId, { recipeId, isMyRecipe });
      }
      clearSavedRecipesCache();
      // Tell the Saved Recipes page to move this card between folder views immediately —
      // its `folders` state is separate from this modal's snapshot and won't otherwise update.
      onFolderChange?.(folderId, String(recipeId), Boolean(isMyRecipe), !wasInFolder);
      // `folders` is a snapshot taken when the modal opened, so patch it here to keep
      // the checkmarks honest without refetching.
      setFolders((current) =>
        current.map((item) => {
          if (item.id !== folderId) return item;
          const remaining = (item.recipes ?? []).filter((ref) => !matchesRecipe(ref));
          return {
            ...item,
            recipes: wasInFolder
              ? remaining
              : [...remaining, { recipeId: String(recipeId), isMyRecipe: Boolean(isMyRecipe) }],
          };
        })
      );
    } catch (error) {
      console.error('Error updating folder:', error);
      alert(`Could not ${wasInFolder ? 'remove recipe from' : 'save recipe to'} folder. Please try again.`);
    } finally {
      setSavingFolderId(null);
    }
  };

  useEffect(() => {
    if (!user) {
      setLiked(false);
      setWantToTry(false);
      return;
    }

    const fetchData = async () => {
      try {
        const data = await getUserRecipeById(recipeId, { isMyRecipe });
        if (data) {
          setLiked(Boolean(data.favorite));
          setWantToTry(Boolean(data.wantToTry));
        }
      } catch (error) {
        console.error('Error fetching recipe data:', error);
      }
    };
    fetchData();
  }, [recipeId, user, getUserRecipeById, isMyRecipe]);

  return (
    <>
      <div className={styles.group}>
        <Tooltip title={actionsDisabled ? 'Login to save recipes' : 'Save to my recipes'} arrow>
          <span>
            <IconButton
              onClick={(event) => {
                stopCardNavigation(event);
                void handleLike();
              }}
              disabled={actionsDisabled}
              style={{ color: liked ? 'var(--danger)' : 'var(--muted-soft)' }}
              size="small"
            >
              <Favorite />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={actionsDisabled ? 'Login to save recipes' : 'Want to try'} arrow>
          <span>
            <IconButton
              onClick={(event) => {
                stopCardNavigation(event);
                void handleWantToTry();
              }}
              disabled={actionsDisabled}
              size="small"
            >
              <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill={wantToTry ? 'var(--accent)' : 'var(--muted-soft)'}><path d="M177-560q14-36 4.5-64T149-680q-33-40-43.5-75.5T102-840h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78ZM200-160q-50 0-85-35t-35-85v-200h561q5-34 27-59.5t54-36.5l185-62 25 76-185 62q-12 4-19.5 14.5T720-462v182q0 50-35 85t-85 35H200Zm0-80h400q17 0 28.5-11.5T640-280v-120H160v120q0 17 11.5 28.5T200-240Zm200-80Z"/></svg>
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={actionsDisabled ? 'Login to save recipes' : 'Save to my folder'} arrow>
          <span>
            <IconButton
              onClick={(event) => {
                stopCardNavigation(event);
                void openFolderModal();
              }}
              disabled={actionsDisabled}
              size="small"
            >
              <FolderOpen style={{ color: 'var(--muted-soft)' }} />
            </IconButton>
          </span>
        </Tooltip>
      </div>

      <Modal open={isFolderModalOpen} onClose={closeFolderModal}>
        <div
          className={styles.folderModalContent}
          onClick={stopCardNavigation}
          onMouseDown={stopCardNavigation}
        >
          <h3 className={styles.folderModalTitle}>Save to my Folder</h3>
          {loadingFolders ? (
            <div className={styles.folderModalText}>Loading folders...</div>
          ) : folders.length === 0 ? (
            <div className={styles.folderModalText}>No folders yet. Create one in Saved Recipes.</div>
          ) : (
            <div className={styles.folderList}>
              {folders.map((folder) => {
                const inFolder = isRecipeInFolder(folder);
                const isSaving = savingFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    className={`${styles.folderSelectButton} ${inFolder ? styles.folderSelectButtonActive : ''}`}
                    onClick={(event) => {
                      stopCardNavigation(event);
                      void handleToggleFolder(folder);
                    }}
                    disabled={isSaving}
                    aria-pressed={inFolder}
                    title={inFolder ? 'Remove from this folder' : 'Add to this folder'}
                  >
                    <span>{folder.name}</span>
                    {isSaving ? (
                      <span className={styles.folderStatus}>{inFolder ? 'Removing...' : 'Saving...'}</span>
                    ) : (
                      inFolder && <Check className={styles.folderCheck} fontSize="small" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <div className={styles.folderModalActions}>
            <button
              type="button"
              className={styles.folderCancelButton}
              onClick={(event) => {
                stopCardNavigation(event);
                closeFolderModal();
              }}
              disabled={Boolean(savingFolderId)}
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
