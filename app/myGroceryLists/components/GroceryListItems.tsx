"use client";

import { useEffect, useRef, useState } from 'react';
import { Checkbox, IconButton } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../AuthContext';
import styles from '../styles.module.scss';

type GroceryListItem = {
  name: string;
  checked: boolean;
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

export default function GroceryListItems({ list }: GroceryListItemsProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [items, setItems] = useState<EditableItem[]>(() => hydrateItems(list.items));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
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

      return nextItems;
    },
    onSuccess: (nextItems) => {
      queryClient.setQueryData(
        ['myGroceryLists', { userId: user?.uid || '' }],
        (old: GroceryListRecord[] | undefined) =>
          (old || []).map((existing) => (existing.id === list.id ? { ...existing, items: nextItems } : existing))
      );
    },
  });

  const persistItems = async (nextItems: EditableItem[]) => {
    setSaving(true);
    setError('');
    try {
      await updateItemsMutation.mutateAsync(nextItems.map(({ name, checked }) => ({ name, checked })));
    } catch (requestError) {
      console.error('Failed to update grocery list:', requestError);
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItem = (index: number) => {
    const nextItems = items.map((item, i) => (i === index ? { ...item, checked: !item.checked } : item));
    setItems(nextItems);
    void persistItems(nextItems);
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

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, index: number) => {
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
      {error && <p className={styles.errorText}>{error}</p>}
      <ul className={styles.itemsList}>
        {items.map((item, index) => (
          <li key={item.id} className={styles.itemRow}>
            <Checkbox
              checked={Boolean(item.checked)}
              onChange={() => handleToggleItem(index)}
              disabled={saving}
              inputProps={{ 'aria-label': `toggle ${item.name || 'item'}` }}
            />

            <input
              ref={(el) => {
                if (el) inputRefs.current.set(item.id, el);
                else inputRefs.current.delete(item.id);
              }}
              className={`${styles.itemInput} ${item.checked ? styles.itemInputChecked : ''}`}
              value={item.name}
              placeholder="New item"
              onChange={(event) => handleNameChange(index, event.target.value)}
              onFocus={() => handleNameFocus(index)}
              onBlur={() => handleNameBlur(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              disabled={saving}
            />

            <IconButton
              className={styles.itemDeleteButton}
              // Keep focus in the input: a blur here would fire a save that disables
              // this button mid-click, swallowing it (and could race the delete).
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleDeleteItem(index)}
              disabled={saving}
              aria-label={`Delete ${item.name || 'item'}`}
              size="small"
            >
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
