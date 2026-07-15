"use client";

import { Modal } from '@mui/material';
import { useAutoGrowTextareas } from '../../hooks/useAutoGrowTextareas';
import { type MergeableIngredient } from '../../utils/groceryItemMerge';
import { NEW_LIST_OPTION, useAddToGroceryList } from './useAddToGroceryList';
import styles from './styles.module.scss';

interface AddToGroceryListModalProps {
  open: boolean;
  onClose: () => void;
  ingredients: MergeableIngredient[];
  baseServings: number;
  initialServings: number;
}

export default function AddToGroceryListModal({
  open,
  onClose,
  ingredients,
  baseServings,
  initialServings,
}: AddToGroceryListModalProps) {
  const {
    lists,
    isLoadingLists,
    selectedListId,
    setSelectedListId,
    newListName,
    setNewListName,
    servings,
    adjustServings,
    lines,
    editLine,
    excludedIndexes,
    selectedCount,
    toggleIngredient,
    error,
    isSaving,
    canSubmit,
    handleAdd,
  } = useAddToGroceryList({ open, ingredients, baseServings, initialServings, onClose });
  const { register: registerLine } = useAutoGrowTextareas<number>();

  return (
    <Modal open={open} onClose={isSaving ? undefined : onClose}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3 className={styles.title}>Add to Grocery List</h3>
          <p className={styles.subtitle}>Pick a list, set servings, and choose what to add.</p>
        </div>

        <div className={styles.body}>
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="grocery-list-select">Grocery list</label>
            <select
              id="grocery-list-select"
              className={styles.select}
              value={selectedListId}
              onChange={(event) => setSelectedListId(event.target.value)}
              disabled={isSaving || isLoadingLists}
            >
              {/* Nothing is selected until the lists load, and a select with no matching
                  option would otherwise show its first entry as though it were chosen. */}
              {!selectedListId && (
                <option value="" disabled>
                  {isLoadingLists ? 'Loading your lists...' : 'Select a list'}
                </option>
              )}
              {lists.map((list) => (
                <option key={list.id} value={list.id}>{list.name}</option>
              ))}
              <option value={NEW_LIST_OPTION}>+ New list...</option>
            </select>

            {selectedListId === NEW_LIST_OPTION && (
              <input
                className={styles.input}
                placeholder="New list name"
                value={newListName}
                onChange={(event) => setNewListName(event.target.value)}
                disabled={isSaving}
              />
            )}
          </div>

          <div className={styles.servingsRow}>
            <span className={styles.fieldLabel}>Servings</span>
            <div className={styles.servingsControl}>
              <button
                type="button"
                className={styles.servingsBtn}
                onClick={() => adjustServings(-1)}
                disabled={isSaving}
                aria-label="Decrease servings"
              >
                −
              </button>
              <span className={styles.servingsValue}>{servings}</span>
              <button
                type="button"
                className={styles.servingsBtn}
                onClick={() => adjustServings(1)}
                disabled={isSaving}
                aria-label="Increase servings"
              >
                +
              </button>
            </div>
          </div>

          <div className={styles.listHeader}>
            <span className={styles.fieldLabel}>Ingredients</span>
            <span className={styles.count} aria-live="polite">
              {selectedCount} of {lines.length}
            </span>
          </div>

          <ul className={styles.ingredientList}>
            {lines.length === 0 && (
              <li className={styles.emptyIngredients}>This recipe has no ingredients to add.</li>
            )}
            {/* The label wraps only the checkbox, never the text: wrapping both would
                toggle the checkbox every time you clicked in to edit. */}
            {lines.map((line, index) => (
              <li key={index} className={styles.ingredientRow}>
                <label className={styles.ingredientCheckboxHit}>
                  <input
                    type="checkbox"
                    className={styles.ingredientCheckbox}
                    checked={!excludedIndexes.has(index)}
                    onChange={() => toggleIngredient(index)}
                    disabled={isSaving}
                    aria-label={`Include ${line || 'ingredient'}`}
                  />
                </label>
                <textarea
                  ref={registerLine(index)}
                  rows={1}
                  className={`${styles.ingredientInput} ${excludedIndexes.has(index) ? styles.ingredientExcluded : ''}`}
                  value={line}
                  onChange={(event) => editLine(index, event.target.value)}
                  // A grocery line is one line; Enter would only add whitespace to strip.
                  onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
                  disabled={isSaving}
                  placeholder="Ingredient"
                  aria-label="Ingredient"
                />
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.footer}>
          {error && <p className={styles.error}>{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button type="button" className={styles.addButton} onClick={handleAdd} disabled={!canSubmit || isSaving}>
              {isSaving ? 'Adding...' : 'Add to List'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
