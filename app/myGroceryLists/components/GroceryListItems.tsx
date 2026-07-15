"use client";

import { useEffect, useRef, useState } from 'react';
import { Checkbox, IconButton } from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import VerticalAlignTopIcon from '@mui/icons-material/VerticalAlignTop';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../AuthContext';
import { useAutoSortItems } from '../hooks/useAutoSortItems';
import SortableVerticalList from './SortableVerticalList';
import styles from '../styles.module.scss';

type GroceryListItem = {
  name: string;
  checked: boolean;
  category?: string;
};

type GroceryListRecord = {
  id: string;
  name: string;
  userId: string;
  items: GroceryListItem[];
};

interface GroceryListItemsProps {
  list: GroceryListRecord;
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

// Grow the field to fit its text so an item is never visually truncated.
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

export default function GroceryListItems({ list }: GroceryListItemsProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { autoSort, isSorting, sortError } = useAutoSortItems();
  const [items, setItems] = useState<EditableItem[]>(() => hydrateItems(list.items));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const inputRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const focusedNameRef = useRef<string>('');

  useEffect(() => {
    if (!pendingFocus) return;
    const id = items[pendingFocus.index]?.id;
    const el = id ? inputRefs.current.get(id) : null;
    if (!el) return;
    el.focus();
    el.setSelectionRange(pendingFocus.caret, pendingFocus.caret);
    setPendingFocus(null);
  }, [pendingFocus, items]);

  // Text re-wraps when the row width changes, so heights measured at mount go stale.
  useEffect(() => {
    const handleResize = () => inputRefs.current.forEach((el) => autoGrow(el));
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const updateItemsMutation = useMutation({
    mutationFn: async (nextItems: GroceryListItem[]) => {
      const response = await fetch(`/api/myGroceryLists/${list.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: nextItems }),
      });

      if (!response.ok) {
        throw new Error('Failed to update grocery list items.');
      }

      // Use the server's copy: it strips blank-named rows, so the cached item
      // count matches what was actually stored.
      const payload = await response.json();
      return (Array.isArray(payload?.items) ? payload.items : nextItems) as GroceryListItem[];
    },
    onSuccess: (nextItems) => {
      queryClient.setQueryData(
        ['myGroceryLists', { userId: user?.uid || '' }],
        (old: GroceryListRecord[] | undefined) =>
          (old || []).map((existing) => (existing.id === list.id ? { ...existing, items: nextItems } : existing))
      );
    },
  });

  const persistItems = async (nextItems: EditableItem[]): Promise<boolean> => {
    setSaving(true);
    setError('');
    try {
      await updateItemsMutation.mutateAsync(nextItems.map(({ name, checked, category }) => ({ name, checked, category })));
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

  // Labels every item, then reorders into store-walk sequence. Items already in
  // the right section keep their relative order, so a hand-tuned run survives.
  const handleAutoSort = async () => {
    const sorted = await autoSort(items);
    if (sorted) await reorderItems(sorted);
  };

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
      <div className={styles.itemsToolbar}>
        <button
          type="button"
          className={styles.autoSortButton}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void handleAutoSort()}
          disabled={saving || isSorting || items.every((item) => !item.name.trim())}
          title="Group items by grocery store section"
        >
          <AutoAwesomeIcon fontSize="small" />
          {isSorting ? 'Sorting...' : 'Auto sort'}
        </button>
      </div>
      <SortableVerticalList
        items={items}
        getKey={(item) => item.id}
        onReorder={(nextItems) => void reorderItems(nextItems)}
        className={styles.itemsList}
        renderItem={(item, handleProps, isOverlay) => {
          const index = items.findIndex((candidate) => candidate.id === item.id);

          return (
            <div className={`${styles.itemRow} ${item.category ? styles.itemRowLabeled : ''}`}>
              <span className={styles.dragHandle} aria-label={`Reorder ${item.name || 'item'}`} {...handleProps}>
                <DragIndicatorIcon fontSize="small" />
              </span>

              <Checkbox
                checked={Boolean(item.checked)}
                onChange={() => handleToggleItem(index)}
                disabled={saving}
                inputProps={{ 'aria-label': `toggle ${item.name || 'item'}` }}
              />

              <textarea
                ref={(el) => {
                  autoGrow(el);
                  // The drag overlay is a duplicate of a live row: registering it would
                  // clobber the real textarea's ref (and delete it again on drop).
                  if (isOverlay) return;
                  if (el) inputRefs.current.set(item.id, el);
                  else inputRefs.current.delete(item.id);
                }}
                rows={1}
                className={`${styles.itemInput} ${item.checked ? styles.itemInputChecked : ''}`}
                value={item.name}
                placeholder="New item"
                onChange={(event) => {
                  handleNameChange(index, event.target.value);
                  autoGrow(event.currentTarget);
                }}
                onFocus={() => handleNameFocus(index)}
                onBlur={() => handleNameBlur(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                disabled={saving}
              />

              {item.category && (
                <span className={styles.itemCategory} title={item.category}>
                  {item.category}
                </span>
              )}

              {/* preventDefault on mousedown keeps focus in the field: a blur would fire a
                  save that disables these buttons mid-click, swallowing it. */}
              <IconButton
                className={styles.itemSendToTopButton}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSendToTop(index)}
                disabled={saving || index <= 0}
                aria-label={`Send ${item.name || 'item'} to top`}
                size="small"
              >
                <VerticalAlignTopIcon fontSize="small" />
              </IconButton>

              <IconButton
                className={styles.itemDeleteButton}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleDeleteItem(index)}
                disabled={saving}
                aria-label={`Delete ${item.name || 'item'}`}
                size="small"
              >
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </div>
          );
        }}
      />
    </div>
  );
}
