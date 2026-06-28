"use client";

import { useRef } from 'react';
import Image from 'next/image';
import { Modal } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { EditRecipeModalProps } from './types';
import type { EditableIngredient } from '../hooks/types';
import StepSymbolsFooter from '../../../components/recipeForm/StepSymbolsFooter';
import { insertSymbolAtCursor } from '../../../components/recipeForm/insertSymbolAtCursor';
import styles from '../styles.module.scss';

export default function EditRecipeModal({
  open,
  isSaving,
  form,
  onClose,
  onImageChange,
  onAddIngredient,
  onRemoveIngredient,
  onEditIngredient,
  onAddStep,
  onRemoveStep,
  onEditStep,
  onSave,
}: EditRecipeModalProps) {
  const stepTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertStepSymbol = (symbol: string) => {
    const { nextValue, nextCursor } = insertSymbolAtCursor(stepTextareaRef.current, form.stepInput, symbol);
    form.setStepInput(nextValue);

    const textarea = stepTextareaRef.current;
    if (!textarea) return;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  };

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
                type="text"
                inputMode="decimal"
                placeholder="Quantity (e.g. 1/4)"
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
            <ul className={styles.editableList}>
              {form.editIngredients.map((ingredient, index) => (
                <li key={`${ingredient.name}-${index}`} className={styles.editIngredientRow}>
                  <input
                    type="text"
                    value={ingredient.name}
                    onChange={(event) =>
                      onEditIngredient(index, { ...ingredient, name: event.target.value })
                    }
                    placeholder="Ingredient name"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={ingredient.quantity}
                    onChange={(event) =>
                      onEditIngredient(index, { ...ingredient, quantity: Number(event.target.value) || 0 })
                    }
                    placeholder="Qty"
                  />
                  <select
                    value={ingredient.measurement}
                    onChange={(event) =>
                      onEditIngredient(index, { ...ingredient, measurement: event.target.value })
                    }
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
                  <button
                    type="button"
                    className={styles.removeIconButton}
                    onClick={() => onRemoveIngredient(index)}
                    aria-label="Remove ingredient"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </button>
                </li>
              ))}
            </ul>

            <h3>Instructions:</h3>
            <div className={styles.editInputBox}>
              <textarea
                ref={stepTextareaRef}
                placeholder="Add step"
                value={form.stepInput}
                onChange={(event) => form.setStepInput(event.target.value)}
              />
              <button type="button" onClick={onAddStep}>Add</button>
            </div>
            <StepSymbolsFooter
              onInsert={insertStepSymbol}
              className={styles.symbolsFooter}
              buttonClassName={styles.symbolButton}
            />
            <ul className={styles.editableList}>
              {form.editSteps.map((step, index) => (
                <li key={`${step}-${index}`} className={styles.editStepRow}>
                  <textarea
                    value={step}
                    onChange={(event) => onEditStep(index, event.target.value)}
                    placeholder="Step"
                  />
                  <button
                    type="button"
                    className={styles.removeIconButton}
                    onClick={() => onRemoveStep(index)}
                    aria-label="Remove step"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </button>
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