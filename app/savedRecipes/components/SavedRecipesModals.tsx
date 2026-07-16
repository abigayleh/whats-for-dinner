"use client";

import AppModal from '../../../components/Modal/Modal';
import type { SavedRecipesModalsProps } from './types';
import styles from './styles.module.scss';

const MODAL_WIDTH = 'min(90vw, 420px)';

export default function SavedRecipesModals({ viewModel }: SavedRecipesModalsProps) {
  return (
    <>
      <AppModal
        open={viewModel.isDeleteOpen}
        onClose={viewModel.closeDeleteModal}
        busy={Boolean(viewModel.deletingRecipeId)}
        width={MODAL_WIDTH}
      >
        <h3 className={styles.deleteModalTitle}>Delete Recipe?</h3>
        <p className={styles.deleteModalText}>
          This will permanently remove
          <strong> {viewModel.recipePendingDelete?.name || 'this recipe'}</strong>
          . This action cannot be undone.
        </p>
        <div className={styles.deleteModalActions}>
          <button
            type="button"
            className={styles.deleteCancelButton}
            onClick={viewModel.closeDeleteModal}
            disabled={Boolean(viewModel.deletingRecipeId)}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.deleteConfirmButton}
            onClick={viewModel.handleConfirmDelete}
            disabled={Boolean(viewModel.deletingRecipeId)}
          >
            {viewModel.deletingRecipeId ? 'Deleting...' : 'Delete Recipe'}
          </button>
        </div>
      </AppModal>

      <AppModal
        open={viewModel.isFolderEditOpen}
        onClose={viewModel.closeFolderEditModal}
        busy={viewModel.isSavingFolderEdit}
        width={MODAL_WIDTH}
      >
        <h3 className={styles.folderModalTitle}>Edit Folder</h3>
        <p className={styles.folderModalText}>Choose a new name for this folder.</p>
        <input
          type="text"
          value={viewModel.folderNameInput}
          onChange={(event) => viewModel.setFolderNameInput(event.target.value)}
          className={styles.folderNameInput}
          placeholder="Folder name"
        />
        <div className={styles.folderModalActions}>
          <button
            type="button"
            className={styles.folderModalCancelButton}
            onClick={viewModel.closeFolderEditModal}
            disabled={viewModel.isSavingFolderEdit}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.folderModalSaveButton}
            onClick={viewModel.handleConfirmFolderEdit}
            disabled={viewModel.isSavingFolderEdit}
          >
            {viewModel.isSavingFolderEdit ? 'Saving...' : 'Save'}
          </button>
        </div>
      </AppModal>

      <AppModal
        open={viewModel.isFolderDeleteOpen}
        onClose={viewModel.closeFolderDeleteModal}
        busy={viewModel.isDeletingFolder}
        width={MODAL_WIDTH}
      >
        <h3 className={styles.folderModalTitle}>Delete Folder?</h3>
        <p className={styles.folderModalText}>
          This will permanently remove
          <strong> {viewModel.folderPendingAction?.name || 'this folder'}</strong>
          {viewModel.subfolderCountForPendingDelete > 0 && (
            <>
              {' and its '}
              <strong>
                {viewModel.subfolderCountForPendingDelete}
                {viewModel.subfolderCountForPendingDelete === 1 ? ' subfolder' : ' subfolders'}
              </strong>
            </>
          )}
          . Your recipes stay in Saved Recipes.
        </p>
        <div className={styles.folderModalActions}>
          <button
            type="button"
            className={styles.folderModalCancelButton}
            onClick={viewModel.closeFolderDeleteModal}
            disabled={viewModel.isDeletingFolder}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.folderModalDeleteButton}
            onClick={viewModel.handleConfirmFolderDelete}
            disabled={viewModel.isDeletingFolder}
          >
            {viewModel.isDeletingFolder ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </AppModal>

      <AppModal
        open={viewModel.isCreateFolderOpen}
        onClose={viewModel.closeCreateFolderModal}
        busy={viewModel.isCreatingFolder}
        width={MODAL_WIDTH}
      >
        <h3 className={styles.folderModalTitle}>
          {viewModel.createFolderParentName ? 'Create Subfolder' : 'Create Folder'}
        </h3>
        <p className={styles.folderModalText}>
          {viewModel.createFolderParentName
            ? `Give your new subfolder of ${viewModel.createFolderParentName} a name.`
            : 'Give your new folder a name.'}
        </p>
        <input
          type="text"
          value={viewModel.newFolderName}
          onChange={(event) => viewModel.setNewFolderName(event.target.value)}
          className={styles.folderNameInput}
          placeholder="Folder name"
        />
        <div className={styles.folderModalActions}>
          <button
            type="button"
            className={styles.folderModalCancelButton}
            onClick={viewModel.closeCreateFolderModal}
            disabled={viewModel.isCreatingFolder}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.folderModalSaveButton}
            onClick={viewModel.handleCreateFolder}
            disabled={viewModel.isCreatingFolder || !viewModel.newFolderName.trim()}
          >
            {viewModel.isCreatingFolder ? 'Creating...' : 'Create'}
          </button>
        </div>
      </AppModal>

      <AppModal
        open={viewModel.isRecipeFolderModalOpen}
        onClose={viewModel.closeRecipeFolderModal}
        busy={Boolean(viewModel.savingRecipeFolderId)}
        width={MODAL_WIDTH}
      >
        <h3 className={styles.folderModalTitle}>Save to my Folder</h3>
        {viewModel.folders.length === 0 ? (
          <div className={styles.folderModalText}>No folders yet. Create one first.</div>
        ) : (
          <div className={styles.folderListInModal}>
            {viewModel.folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                className={styles.folderSelectButton}
                onClick={() => viewModel.handleSaveMyRecipeToFolder(folder.id)}
                disabled={viewModel.savingRecipeFolderId === folder.id}
              >
                {viewModel.savingRecipeFolderId === folder.id ? 'Saving...' : folder.name}
              </button>
            ))}
          </div>
        )}
        <div className={styles.folderModalActions}>
          <button
            type="button"
            className={styles.folderModalCancelButton}
            onClick={viewModel.closeRecipeFolderModal}
            disabled={Boolean(viewModel.savingRecipeFolderId)}
          >
            Close
          </button>
        </div>
      </AppModal>
    </>
  );
}
