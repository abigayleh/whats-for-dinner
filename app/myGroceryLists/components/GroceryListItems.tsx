"use client";

import { useState } from 'react';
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

export default function GroceryListItems({ list }: GroceryListItemsProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateItemsMutation = useMutation({
    mutationFn: async (items: GroceryListItem[]) => {
      const response = await fetch(`/api/myGroceryLists/${list.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) {
        throw new Error('Failed to update grocery list items.');
      }

      return items;
    },
    onSuccess: (items) => {
      queryClient.setQueryData(
        ['myGroceryLists', { userId: user?.uid || '' }],
        (old: GroceryListRecord[] | undefined) =>
          (old || []).map((existing) => (existing.id === list.id ? { ...existing, items } : existing))
      );
    },
  });

  const persistItems = async (items: GroceryListItem[]) => {
    setSaving(true);
    setError('');
    try {
      await updateItemsMutation.mutateAsync(items);
    } catch (requestError) {
      console.error('Failed to update grocery list:', requestError);
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItem = (itemIndex: number) => {
    const nextItems = list.items.map((item, index) => (
      index === itemIndex ? { ...item, checked: !item.checked } : item
    ));
    void persistItems(nextItems);
  };

  const handleDeleteItem = (itemIndex: number) => {
    const nextItems = list.items.filter((_item, index) => index !== itemIndex);

    if (nextItems.length === 0) {
      setError('A grocery list must contain at least one item.');
      return;
    }

    void persistItems(nextItems);
  };

  const handleItemNameBlur = (itemIndex: number, newName: string) => {
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setError('Item name cannot be empty.');
      return;
    }

    if (trimmedName === list.items[itemIndex]?.name) return;

    const nextItems = list.items.map((item, index) => (
      index === itemIndex ? { ...item, name: trimmedName } : item
    ));
    void persistItems(nextItems);
  };

  return (
    <div>
      {error && <p className={styles.errorText}>{error}</p>}
      <ul className={styles.itemsList}>
        {list.items.map((item, index) => (
          <li key={`${item.name}-${index}`} className={styles.itemRow}>
            <Checkbox
              checked={Boolean(item.checked)}
              onChange={() => handleToggleItem(index)}
              disabled={saving}
              inputProps={{ 'aria-label': `toggle ${item.name}` }}
            />

            <input
              className={`${styles.itemInput} ${item.checked ? styles.itemInputChecked : ''}`}
              defaultValue={item.name}
              onBlur={(event) => handleItemNameBlur(index, event.target.value)}
              disabled={saving}
            />

            <IconButton
              className={styles.itemDeleteButton}
              onClick={() => handleDeleteItem(index)}
              disabled={saving}
              aria-label={`Delete ${item.name}`}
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
