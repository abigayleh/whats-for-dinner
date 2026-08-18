'use client';

import { useState } from 'react';
import { IconButton, Tooltip, Modal } from '@mui/material';
import { Check, Favorite, FolderOpen } from '@mui/icons-material';
import { useAuth } from '../../app/AuthContext';
import { useToast } from '../../app/ToastContext';
import { useUserRecipeStatus } from '../../app/hooks/useUserRecipesQuery';
import { useToggleFavorite, useToggleWantToTry } from '../../app/hooks/useUserRecipeMutations';
import { useUserFoldersQuery } from '../../app/hooks/useUserFoldersQuery';
import { useAddRecipeToFolder, useRemoveRecipeFromFolder } from '../../app/hooks/useUserFolderMutations';
import type { UserFolder } from '../../app/savedRecipes/types';
import type { RecipeRatingProps } from './types';
import styles from './styles.module.scss';

const stopCardNavigation = (event: React.MouseEvent<HTMLElement>) => {
  event.preventDefault();
  event.stopPropagation();
};

type RecipeSaveActionsProps = Pick<RecipeRatingProps, 'recipeId' | 'isMyRecipe'>;

// Reads favorite/wantToTry/folder status straight from the shared query caches and writes
// through the optimistic mutation hooks — no local state to keep in sync with Firestore.
export default function RecipeSaveActions({ recipeId, isMyRecipe = false }: RecipeSaveActionsProps) {
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);

  const { user } = useAuth();
  const { showToast } = useToast();
  const { favorite, wantToTry } = useUserRecipeStatus(recipeId, isMyRecipe);
  const toggleFavorite = useToggleFavorite();
  const toggleWantToTry = useToggleWantToTry();
  // Only fetch folders once the modal opens — every recipe card mounts this component, so an
  // eager subscription would read folders on pages (e.g. Browse Recipes) that never use them.
  const foldersQuery = useUserFoldersQuery({ enabled: isFolderModalOpen });
  const addToFolder = useAddRecipeToFolder();
  const removeFromFolder = useRemoveRecipeFromFolder();
  const folders = (foldersQuery.data ?? []) as UserFolder[];
  const actionsDisabled = !user;

  // Same normalization as addRecipeToFolder/removeRecipeFromFolder — the pair is what
  // identifies a recipe, so a numeric id or a missing flag must not read as a miss.
  const matchesRecipe = (ref: UserFolder['recipes'][number]) =>
    String(ref.recipeId) === String(recipeId) && Boolean(ref.isMyRecipe) === Boolean(isMyRecipe);

  const isRecipeInFolder = (folder: UserFolder) => (folder.recipes ?? []).some(matchesRecipe);

  const handleLike = () => {
    toggleFavorite.mutate(
      { recipeId, isMyRecipe },
      { onError: () => showToast('Could not update favorite. Please try again.') }
    );
  };

  const handleWantToTry = () => {
    toggleWantToTry.mutate(
      { recipeId, isMyRecipe },
      { onError: () => showToast('Could not update want to try. Please try again.') }
    );
  };

  const openFolderModal = () => {
    if (!user) return;
    // Opening enables the folders query above, which fetches (or reads cache) on first open.
    setIsFolderModalOpen(true);
  };

  const closeFolderModal = () => {
    if (addToFolder.isPending || removeFromFolder.isPending) return;
    setIsFolderModalOpen(false);
  };

  const pendingFolderId = addToFolder.isPending
    ? addToFolder.variables?.folderId
    : removeFromFolder.isPending
      ? removeFromFolder.variables?.folderId
      : null;
  const isRemoving = removeFromFolder.isPending;

  const handleToggleFolder = (folder: UserFolder) => {
    const folderId = folder.id;
    if (!folderId || pendingFolderId) return;

    const wasInFolder = isRecipeInFolder(folder);
    const mutation = wasInFolder ? removeFromFolder : addToFolder;
    mutation.mutate(
      { folderId, recipeId: String(recipeId), isMyRecipe: Boolean(isMyRecipe) },
      {
        onError: () =>
          showToast(`Could not ${wasInFolder ? 'remove recipe from' : 'save recipe to'} folder. Please try again.`),
      }
    );
  };

  return (
    <>
      <div className={styles.group}>
        <Tooltip title={actionsDisabled ? 'Login to save recipes' : 'Save to my recipes'} arrow>
          <span>
            <IconButton
              data-testid="save-favorite"
              onClick={(event) => {
                stopCardNavigation(event);
                handleLike();
              }}
              disabled={actionsDisabled}
              style={{ color: favorite ? 'var(--danger)' : 'var(--muted-soft)' }}
              size="small"
            >
              <Favorite />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={actionsDisabled ? 'Login to save recipes' : 'Want to try'} arrow>
          <span>
            <IconButton
              data-testid="save-want-to-try"
              onClick={(event) => {
                stopCardNavigation(event);
                handleWantToTry();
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
              data-testid="save-to-folder"
              onClick={(event) => {
                stopCardNavigation(event);
                openFolderModal();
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
          data-testid="folder-modal"
          className={styles.folderModalContent}
          onClick={stopCardNavigation}
          onMouseDown={stopCardNavigation}
        >
          <h3 className={styles.folderModalTitle}>Save to my Folder</h3>
          {foldersQuery.isLoading ? (
            <div className={styles.folderModalText}>Loading folders...</div>
          ) : folders.length === 0 ? (
            <div className={styles.folderModalText}>No folders yet. Create one in Saved Recipes.</div>
          ) : (
            <div className={styles.folderList}>
              {folders.map((folder) => {
                const inFolder = isRecipeInFolder(folder);
                const isSaving = pendingFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    data-testid="folder-option"
                    className={`${styles.folderSelectButton} ${inFolder ? styles.folderSelectButtonActive : ''}`}
                    onClick={(event) => {
                      stopCardNavigation(event);
                      handleToggleFolder(folder);
                    }}
                    disabled={isSaving}
                    aria-pressed={inFolder}
                    title={inFolder ? 'Remove from this folder' : 'Add to this folder'}
                  >
                    <span>{folder.name}</span>
                    {isSaving ? (
                      <span className={styles.folderStatus}>{isRemoving ? 'Removing...' : 'Saving...'}</span>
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
              disabled={Boolean(pendingFolderId)}
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
