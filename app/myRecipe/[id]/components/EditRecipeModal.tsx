"use client";

import Image from 'next/image';
import { Modal } from '@mui/material';
import type { EditRecipeModalProps } from './types';
import styles from '../styles.module.scss';

export default function EditRecipeModal({
  open,
  isSaving,
  form,
  onClose,
  onImageChange,
  onAddIngredient,
  onRemoveIngredient,
  onAddStep,
  onRemoveStep,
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
            <h3>Ingredients:</h3>
            <div className={styles.editInputBox}>
              <input
                type="text"
                placeholder="Ingredient name"
                value={form.ingredientNameInput}
                onChange={(event) => form.setIngredientNameInput(event.target.value)}
              />
              <input
                type="number"
                placeholder="Quantity"
                step="0.01"
                value={form.ingredientQuantityInput}
                onChange={(event) => form.setIngredientQuantityInput(event.target.value)}
              />
              <select
                value={form.ingredientMeasurementInput}
                onChange={(event) => form.setIngredientMeasurementInput(event.target.value)}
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
              <button type="button" onClick={onAddIngredient}>Add</button>
            </div>
            <ul>
              {form.editIngredients.map((ingredient, index) => (
                <li key={`${ingredient.name}-${index}`}>
                  {ingredient.name} - {ingredient.quantity} {ingredient.measurement}
                  <button type="button" onClick={() => onRemoveIngredient(index)}>❌</button>
                </li>
              ))}
            </ul>

            <h3>Instructions:</h3>
            <div className={styles.editInputBox}>
              <textarea
                placeholder="Add step"
                value={form.stepInput}
                onChange={(event) => form.setStepInput(event.target.value)}
              />
              <button type="button" onClick={onAddStep}>Add</button>
            </div>
            <ul>
              {form.editSteps.map((step, index) => (
                <li key={`${step}-${index}`}>
                  {step}
                  <button type="button" onClick={() => onRemoveStep(index)}>❌</button>
                </li>
              ))}
            </ul>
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