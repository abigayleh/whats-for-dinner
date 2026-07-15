"use client";

import { Modal } from '@mui/material';
import RecipeForm from '../../../components/recipeForm/RecipeForm';
import type { EditRecipeModalProps } from './types';
import styles from '../styles.module.scss';

export default function EditRecipeModal({ open, isSaving, form, onClose, onSave }: EditRecipeModalProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className={styles.editModalContent}>
        <header className={styles.editModalHeader}>
          <h2 className={styles.editModalTitle}>Edit Recipe</h2>
          <p className={styles.editModalSubtitle}>Update the details and save your changes.</p>
        </header>

        <RecipeForm form={form} />

        <div className={styles.editModalActions}>
          <button type="button" className={styles.editCancelButton} onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
          <button type="button" className={styles.editSaveButton} onClick={onSave} disabled={isSaving}>
            {isSaving ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
