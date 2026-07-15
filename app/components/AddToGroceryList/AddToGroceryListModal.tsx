"use client";

import { Modal } from '@mui/material';
import { ingredientToLine, type MergeableIngredient } from '../../utils/groceryItemMerge';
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
    scaledIngredients,
    excludedIndexes,
    selectedCount,
    toggleIngredient,
    error,
    isSaving,
    canSubmit,
    handleAdd,
  } = useAddToGroceryList({ open, ingredients, baseServings, initialServings, onClose });

  const listOptions = [
    ...lists.map((list) => ({ id: list.id, label: list.name })),
    { id: NEW_LIST_OPTION, label: '+ New list...' },
  ];

  return (
    <Modal open={open} onClose={isSaving ? undefined : onClose}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3 className={styles.title}>Add to Grocery List</h3>
          <p className={styles.subtitle}>Pick a list, set servings, and choose what to add.</p>
        </div>

        <div className={styles.body}>
          <div className={styles.field}>
            <span className={styles.fieldLabel} id="grocery-list-label">Grocery list</span>
            <div className={styles.listOptions} aria-labelledby="grocery-list-label">
              {isLoadingLists && <p className={styles.loadingLists}>Loading your lists...</p>}
              {listOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selectedListId === option.id}
                  className={`${styles.listOption} ${selectedListId === option.id ? styles.listOptionSelected : ''}`}
                  onClick={() => setSelectedListId(option.id)}
                  disabled={isSaving}
                >
                  <span>{option.label}</span>
                  {selectedListId === option.id && <span aria-hidden="true">✓</span>}
                </button>
              ))}
            </div>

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
              {selectedCount} of {scaledIngredients.length}
            </span>
          </div>

          <ul className={styles.ingredientList}>
            {scaledIngredients.length === 0 && (
              <li className={styles.emptyIngredients}>This recipe has no ingredients to add.</li>
            )}
            {scaledIngredients.map((ingredient, index) => (
              <li key={`${ingredient.name}-${index}`}>
                <label
                  className={`${styles.ingredientLabel} ${excludedIndexes.has(index) ? styles.ingredientExcluded : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={!excludedIndexes.has(index)}
                    onChange={() => toggleIngredient(index)}
                    disabled={isSaving}
                  />
                  <span>{ingredientToLine(ingredient)}</span>
                </label>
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
