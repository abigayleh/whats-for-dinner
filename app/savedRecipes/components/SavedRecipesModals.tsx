"use client";

import { useRef } from 'react';
import Image from 'next/image';
import { Modal } from '@mui/material';
import type { SavedRecipesModalsProps } from './types';
import StepSymbolsFooter from '../../components/recipeForm/StepSymbolsFooter';
import { insertSymbolAtCursor } from '../../components/recipeForm/insertSymbolAtCursor';
import styles from './styles.module.scss';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesModals({ viewModel }: SavedRecipesModalsProps) {
  const stepTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertStepSymbol = (symbol: string) => {
    const { nextValue, nextCursor } = insertSymbolAtCursor(stepTextareaRef.current, viewModel.stepInput, symbol);
    viewModel.setStepInput(nextValue);

    const textarea = stepTextareaRef.current;
    if (!textarea) return;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  };

  return (
    <>
      <Modal open={viewModel.isEditOpen} onClose={viewModel.closeEditModal}>
        <div className={styles.editModalContent}>
          <h2 className={styles.editModalTitle}>Edit Recipe</h2>
          <div className={styles.editFormContainer}>
            <div className={styles.editContainer}>
              <input
                type="text"
                value={viewModel.editTitle}
                onChange={(event) => viewModel.setEditTitle(event.target.value)}
                placeholder="Recipe Title"
              />
              <input type="file" accept="image/*" onChange={viewModel.handleEditImageChange} />
              {viewModel.editImageUrl ? (
                <div className={styles.editPreview}>
                  <Image src={viewModel.editImageUrl} alt="Recipe preview" width={300} height={300} unoptimized />
                </div>
              ) : (
                <div className={appStyles.placeholderImage}>No image</div>
              )}
            </div>

            <div className={styles.editContainer}>
              <h3>Ingredients:</h3>
              <div className={styles.editInputBox}>
                <input
                  type="text"
                  placeholder="Ingredient name"
                  value={viewModel.ingredientNameInput}
                  onChange={(event) => viewModel.setIngredientNameInput(event.target.value)}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Quantity (e.g. 1/4)"
                  value={viewModel.ingredientQuantityInput}
                  onChange={(event) => viewModel.setIngredientQuantityInput(event.target.value)}
                />
                <select
                  value={viewModel.ingredientMeasurementInput}
                  onChange={(event) => viewModel.setIngredientMeasurementInput(event.target.value)}
                >
                  <option value="cups">cups</option>
                  <option value="tablespoons">tablespoons</option>
                  <option value="teaspoons">teaspoons</option>
                  <option value="grams">grams</option>
                  <option value="ml">ml</option>
                  <option value="liters">liters</option>
                  <option value="oz">oz</option>
                  <option value="lbs">lbs</option>
                  <option value="whole">whole</option>
                </select>
                <button type="button" onClick={viewModel.addEditIngredient}>Add</button>
              </div>
              <ul>
                {viewModel.editIngredients.map((ingredient, index) => (
                  <li key={`${ingredient.name}-${index}`}>
                    {ingredient.name} - {ingredient.quantity} {ingredient.measurement}
                    <button type="button" onClick={() => viewModel.removeEditIngredient(index)}>❌</button>
                  </li>
                ))}
              </ul>

              <h3>Instructions:</h3>
              <div className={styles.editInputBox}>
                <textarea
                  ref={stepTextareaRef}
                  placeholder="Add step"
                  value={viewModel.stepInput}
                  onChange={(event) => viewModel.setStepInput(event.target.value)}
                />
                <button type="button" onClick={viewModel.addEditStep}>Add</button>
              </div>
              <StepSymbolsFooter
                onInsert={insertStepSymbol}
                className={styles.symbolsFooter}
                buttonClassName={styles.symbolButton}
              />
              <ul>
                {viewModel.editSteps.map((step, index) => (
                  <li key={`${step}-${index}`}>
                    {step}
                    <button type="button" onClick={() => viewModel.removeEditStep(index)}>❌</button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className={styles.editModalActions}>
            <button
              type="button"
              className={styles.editCancelButton}
              onClick={viewModel.closeEditModal}
              disabled={viewModel.isSavingEdit}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.editSaveButton}
              onClick={viewModel.handleSaveEdit}
              disabled={viewModel.isSavingEdit}
            >
              {viewModel.isSavingEdit ? 'Saving Recipe...' : 'Save Recipe'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={viewModel.isDeleteOpen} onClose={viewModel.closeDeleteModal}>
        <div className={styles.deleteModalContent}>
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
        </div>
      </Modal>

      <Modal open={viewModel.isFolderEditOpen} onClose={viewModel.closeFolderEditModal}>
        <div className={styles.folderEditModalContent}>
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
        </div>
      </Modal>

      <Modal open={viewModel.isFolderDeleteOpen} onClose={viewModel.closeFolderDeleteModal}>
        <div className={styles.folderDeleteModalContent}>
          <h3 className={styles.folderModalTitle}>Delete Folder?</h3>
          <p className={styles.folderModalText}>
            This will permanently remove
            <strong> {viewModel.folderPendingAction?.name || 'this folder'}</strong>
            .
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
        </div>
      </Modal>

      <Modal open={viewModel.isCreateFolderOpen} onClose={viewModel.closeCreateFolderModal}>
        <div className={styles.folderEditModalContent}>
          <h3 className={styles.folderModalTitle}>Create Folder</h3>
          <p className={styles.folderModalText}>Give your new folder a name.</p>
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
        </div>
      </Modal>

      <Modal open={viewModel.isRecipeFolderModalOpen} onClose={viewModel.closeRecipeFolderModal}>
        <div className={styles.folderEditModalContent}>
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
        </div>
      </Modal>
    </>
  );
}