"use client";

import Image from 'next/image';
import { Modal } from '@mui/material';
import type { EditRecipeModalProps } from './types';
import StepsEditor from '../../../../components/StepsEditor/StepsEditor';
import IngredientLinesEditor from '../../../../components/IngredientLinesEditor/IngredientLinesEditor';
import styles from '../styles.module.scss';

export default function EditRecipeModal({
  open,
  isSaving,
  form,
  stepsEditor,
  ingredientsEditor,
  onClose,
  onImageChange,
  onSave,
}: EditRecipeModalProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className={styles.editModalContent}>
        <h2 className={styles.editModalTitle}>Edit Recipe</h2>
        <div className={styles.editFormContainer}>
          <div className={styles.editContainer}>
            <input
              type="text"
              value={form.editTitle}
              onChange={(event) => form.setEditTitle(event.target.value)}
              placeholder="Recipe Title"
            />
            <input type="file" accept="image/*" onChange={onImageChange} />
            {form.editImageUrl ? (
              <div className={styles.editPreview}>
                <Image src={form.editImageUrl} alt="Recipe preview" width={300} height={300} unoptimized />
              </div>
            ) : (
              <div className={styles.placeholderImage}>No image</div>
            )}
          </div>

          <div className={styles.editContainer}>
            <div className={styles.sectionHeaderRow}>
              <h3>Ingredients:</h3>
              <button type="button" className={styles.addSectionButton} onClick={ingredientsEditor.addSectionHeader}>
                + Add Section
              </button>
            </div>
            <IngredientLinesEditor editor={ingredientsEditor} />

            <div className={styles.sectionHeaderRow}>
              <h3>Instructions:</h3>
              <button type="button" className={styles.addSectionButton} onClick={stepsEditor.addSectionHeader}>
                + Add Section
              </button>
            </div>
            <StepsEditor editor={stepsEditor} />
          </div>
        </div>

        <div className={styles.editModalActions}>
          <button type="button" className={styles.editCancelButton} onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
          <button type="button" className={styles.editSaveButton} onClick={onSave} disabled={isSaving}>
            {isSaving ? 'Saving Recipe...' : 'Save Recipe'}
          </button>
        </div>
      </div>
    </Modal>
  );
}