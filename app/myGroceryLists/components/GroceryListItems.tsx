"use client";

import { useEffect, useRef, useState } from 'react';
import { Checkbox, IconButton } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import VerticalAlignTopIcon from '@mui/icons-material/VerticalAlignTop';
import { useAutoGrowTextareas } from '../../hooks/useAutoGrowTextareas';
import type { QuickAddItem } from '../../hooks/useQuickAddItems';
import { isGroceryCategory } from '../../utils/groceryCategories';
import {
  extractItemName,
  lineToIngredient,
  mergeIngredientsIntoItems,
  normalizeIngredientName,
} from '../../utils/groceryItemMerge';
import { useAutoSortItems } from '../hooks/useAutoSortItems';
import { useUpdateGroceryListItems, type GroceryListItem } from '../hooks/useUpdateGroceryListItems';
import SortableVerticalList from './SortableVerticalList';
import styles from '../styles.module.scss';

type GroceryListRecord = {
  id: string;
  name: string;
  userId: string;
  items: GroceryListItem[];
};

interface GroceryListItemsProps {
  list: GroceryListRecord;
  // Incremented by the header's Auto sort button. Sorting has to run in here
  // because this component owns the live rows — the header only has a
  // render-old cache snapshot, which would drop unsaved edits.
  autoSortSignal: number;
  onSortingChange: (isSorting: boolean) => void;
  // Set by the header's Quick add modal. Merged in here for the same reason
  // sorting is: the header would write over unsaved edits. The nonce is what
  // makes a repeat add of the same items fire again.
  quickAddRequest?: { nonce: number; items: QuickAddItem[] };
  onQuickAddHandled: () => void;
}

interface EditableItem extends GroceryListItem {
  id: string;
}

interface PendingFocus {
  index: number;
  caret: number;
}

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `item-${Math.random().toString(36).slice(2)}`;
}

function hydrateItems(items: GroceryListItem[]): EditableItem[] {
  const hydrated = items.map((item) => ({ ...item, id: makeId() }));
  return hydrated.length > 0 ? hydrated : [{ id: makeId(), name: '', checked: false }];
}

export default function GroceryListItems({
  list,
  autoSortSignal,
  onSortingChange,
  quickAddRequest,
  onQuickAddHandled,
}: GroceryListItemsProps) {
  const updateItemsMutation = useUpdateGroceryListItems();
  const { autoSort, isSorting, sortError } = useAutoSortItems();
  const [items, setItems] = useState<EditableItem[]>(() => hydrateItems(list.items));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const { register: registerInput, elements: inputRefs } = useAutoGrowTextareas<string>();
  const focusedNameRef = useRef<string>('');

  useEffect(() => {
    if (!pendingFocus) return;
    const id = items[pendingFocus.index]?.id;
    const el = id ? inputRefs.current.get(id) : null;
    if (!el) return;
    el.focus();
    el.setSelectionRange(pendingFocus.caret, pendingFocus.caret);
    setPendingFocus(null);
  }, [pendingFocus, items, inputRefs]);

  const persistItems = async (nextItems: EditableItem[]): Promise<boolean> => {
    setSaving(true);
    setError('');
    try {
      await updateItemsMutation.mutateAsync({ listId: list.id, items: nextItems });
      return true;
    } catch (requestError) {
      console.error('Failed to update grocery list:', requestError);
      setError('Could not save changes. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Reordering is optimistic and rolls back if the save fails.
  const reorderItems = async (nextItems: EditableItem[]) => {
    const previousItems = items;
    setItems(nextItems);
    const saved = await persistItems(nextItems);
    if (!saved) setItems(previousItems);
  };

  // Held in a ref so the signal effect below can stay keyed on the signal alone
  // and still see the current rows.
  const runAutoSortRef = useRef(async () => {});
  runAutoSortRef.current = async () => {
    const sorted = await autoSort(items);
    if (sorted) await reorderItems(sorted);
  };

  useEffect(() => {
    if (!autoSortSignal) return;
    void runAutoSortRef.current();
  }, [autoSortSignal]);

  // Same ref trick as auto sort, so the effect can key on the nonce alone.
  const runQuickAddRef = useRef(async (_quickAddItems: QuickAddItem[]) => {});
  runQuickAddRef.current = async (quickAddItems) => {
    const ingredients = quickAddItems
      .map((item) => lineToIngredient(item.name))
      .filter((ingredient) => ingredient !== null);
    if (ingredients.length === 0) return;

    // Drop the placeholder blank row first: the merge would keep it, and the
    // server strips it on save, leaving a phantom row until the next remount.
    const named = items.filter((item) => item.name.trim());

    // mergeIngredientsIntoItems spreads existing rows, so their client ids
    // survive; only rows it appends need a fresh one.
    const merged = mergeIngredientsIntoItems(named, ingredients).map((item) => {
      const existing = item as EditableItem;
      return existing.id ? existing : { ...item, id: makeId() };
    });

    // The merge drops the quick add row's tag, so re-apply it by name. An item
    // already labelled keeps its label — Auto sort's answer isn't overwritten.
    const tagByName = new Map<string, string>();
    quickAddItems.forEach((item) => {
      if (item.category) tagByName.set(normalizeIngredientName(extractItemName(item.name)), item.category);
    });

    await reorderItems(
      merged.map((item) => {
        if (item.category) return item;
        const category = tagByName.get(normalizeIngredientName(extractItemName(item.name)));
        return category ? { ...item, category } : item;
      })
    );
  };

  const quickAddHandledRef = useRef(onQuickAddHandled);
  quickAddHandledRef.current = onQuickAddHandled;

  const quickAddNonce = quickAddRequest?.nonce ?? 0;
  useEffect(() => {
    if (!quickAddNonce) return;
    const requestedItems = quickAddRequest?.items ?? [];
    // Consume the request the moment it's picked up. This component unmounts
    // when the card collapses, so a request left sitting in the parent would be
    // replayed by the next mount — and merging sums quantities, so a collapse
    // and re-expand would silently double every item this added.
    quickAddHandledRef.current();
    void runQuickAddRef.current(requestedItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the nonce is the signal; items ride along in the ref.
  }, [quickAddNonce]);

  const sortingChangeRef = useRef(onSortingChange);
  sortingChangeRef.current = onSortingChange;
  useEffect(() => {
    sortingChangeRef.current(isSorting);
  }, [isSorting]);

  const handleToggleItem = (index: number) => {
    const nextItems = items.map((item, i) => (i === index ? { ...item, checked: !item.checked } : item));
    setItems(nextItems);
    void persistItems(nextItems);
  };

  const handleSendToTop = (index: number) => {
    if (index <= 0) return;
    void reorderItems([items[index], ...items.filter((_item, i) => i !== index)]);
  };

  const handleNameChange = (index: number, name: string) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, name } : item)));
  };

  // Only persist when the name actually changed — a blur alone shouldn't fire a
  // save (which would briefly disable the row's controls for no reason).
  const handleNameFocus = (index: number) => {
    focusedNameRef.current = items[index]?.name ?? '';
  };

  const handleNameBlur = (index: number) => {
    const item = items[index];
    if (!item?.name.trim()) return;
    if (item.name === focusedNameRef.current) return;
    void persistItems(items);
  };

  // Deleting an existing item persists immediately. Emptying the list is allowed;
  // a blank row is kept so there's always an input to type into.
  const handleDeleteItem = (index: number) => {
    const nextItems = items.filter((_item, i) => i !== index);
    setItems(nextItems.length > 0 ? nextItems : hydrateItems([]));
    void persistItems(nextItems);
  };

  // Enter always inserts a fresh blank item right after the current one and
  // focuses it — unlike Steps/Ingredients, it doesn't split text at the cursor.
  const handleAddItemAfter = (index: number) => {
    const newItem: EditableItem = { id: makeId(), name: '', checked: false };
    setItems((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, newItem);
      return next;
    });
    setPendingFocus({ index: index + 1, caret: 0 });
  };

  // Backspace at the very start of a field deletes that item outright (never merges
  // text into the previous item, since concatenating grocery item names doesn't make
  // sense) and focuses the end of the previous item. The very first item is a no-op.
  const handleBackspaceDelete = (index: number) => {
    if (index <= 0) return;

    const previous = items[index - 1];
    const nextItems = items.filter((_item, i) => i !== index);
    setItems(nextItems);
    setPendingFocus({ index: index - 1, caret: previous.name.length });
    void persistItems(nextItems);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddItemAfter(index);
      return;
    }

    const target = event.currentTarget;
    if (event.key === 'Backspace' && target.selectionStart === 0 && target.selectionEnd === 0) {
      event.preventDefault();
      handleBackspaceDelete(index);
    }
  };

  return (
    <div>
      {(error || sortError) && <p className={styles.errorText}>{error || sortError}</p>}
      <SortableVerticalList
        items={items}
        getKey={(item) => item.id}
        onReorder={(nextItems) => void reorderItems(nextItems)}
        className={styles.itemsList}
        dragMode="row"
        renderItem={(item, handleProps, isOverlay) => {
          const index = items.findIndex((candidate) => candidate.id === item.id);
          // Guarded rather than trusting the field: items stored before "Other"
          // was retired would otherwise render an uncoloured chip.
          const category = isGroceryCategory(item.category) ? item.category : null;

          // The whole row is the drag grip. Interactive children stop the drag
          // listeners so editing text, ticking, and tapping buttons still work.
          return (
            <div className={styles.itemRow} {...handleProps}>
              <Checkbox
                className={styles.itemCheckbox}
                checked={Boolean(item.checked)}
                onChange={() => handleToggleItem(index)}
                onMouseDown={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
                disabled={saving}
                inputProps={{ 'aria-label': `toggle ${item.name || 'item'}` }}
              />

              <textarea
                ref={registerInput(item.id, { track: !isOverlay })}
                rows={1}
                className={`${styles.itemInput} ${item.checked ? styles.itemInputChecked : ''}`}
                value={item.name}
                placeholder="New item"
                onChange={(event) => handleNameChange(index, event.target.value)}
                onFocus={() => handleNameFocus(index)}
                onBlur={() => handleNameBlur(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                // Keep text selection (mouse) and tap-to-edit (touch) from
                // starting a row drag.
                onMouseDown={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
                disabled={saving}
              />

              <div className={styles.itemFooter}>
                {category && (
                  <span className={styles.itemCategory} data-category={category} title={category}>
                    {category}
                  </span>
                )}

                {/* preventDefault on mousedown keeps focus in the field: a blur would fire a
                    save that disables these buttons mid-click, swallowing it. stopPropagation
                    keeps the click from arming a row drag. */}
                <IconButton
                  className={styles.itemSendToTopButton}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onTouchStart={(event) => event.stopPropagation()}
                  onClick={() => handleSendToTop(index)}
                  disabled={saving || index <= 0}
                  aria-label={`Send ${item.name || 'item'} to top`}
                  size="small"
                >
                  <VerticalAlignTopIcon fontSize="small" />
                </IconButton>

                <IconButton
                  className={styles.itemDeleteButton}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onTouchStart={(event) => event.stopPropagation()}
                  onClick={() => handleDeleteItem(index)}
                  disabled={saving}
                  aria-label={`Delete ${item.name || 'item'}`}
                  size="small"
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </div>
            </div>
          );
        }}
      />
    </div>
  );
}
