"use client";

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Checkbox, IconButton } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import styles from './styles.module.scss';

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

export default function GroceryListDetailPage() {
  const queryClient = useQueryClient();
  const params = useParams<{ id: string }>();
  const listId = useMemo(() => String(params?.id || '').trim(), [params?.id]);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const groceryListQuery = useQuery({
    queryKey: ['myGroceryList', { listId }],
    enabled: Boolean(listId),
    queryFn: async () => {
      const response = await fetch(`/api/myGroceryLists/${listId}`);

      if (!response.ok) {
        throw new Error('Failed to load grocery list.');
      }

      const payload = await response.json();
      return (payload?.groceryList || null) as GroceryListRecord | null;
    },
    staleTime: 30 * 1000,
  });

  const updateItemsMutation = useMutation({
    mutationFn: async (items: GroceryListItem[]) => {
      if (!listId) {
        throw new Error('Missing grocery list id.');
      }

      const response = await fetch(`/api/myGroceryLists/${listId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) {
        throw new Error('Failed to update grocery list items.');
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['myGroceryList'] }),
        queryClient.invalidateQueries({ queryKey: ['myGroceryLists'] }),
      ]);
    },
  });

  const groceryList = groceryListQuery.data || null;
  const loading = groceryListQuery.isLoading;
  const pageError = error || (groceryListQuery.isError ? 'Could not load this grocery list.' : '');

  const persistItems = async (items: GroceryListItem[]) => {
    if (!groceryList) return;

    try {
      setSaving(true);
      await updateItemsMutation.mutateAsync(items);
      queryClient.setQueryData(['myGroceryList', { listId }], {
        ...groceryList,
        items,
      });
    } catch (requestError) {
      console.error('Failed to update grocery list:', requestError);
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItem = (itemIndex: number) => {
    if (!groceryList) return;
    const nextItems = groceryList.items.map((item, index) => (
      index === itemIndex ? { ...item, checked: !item.checked } : item
    ));
    void persistItems(nextItems);
  };

  const handleDeleteItem = (itemIndex: number) => {
    if (!groceryList) return;
    const nextItems = groceryList.items.filter((_item, index) => index !== itemIndex);

    if (nextItems.length === 0) {
      setError('A grocery list must contain at least one item.');
      return;
    }

    void persistItems(nextItems);
  };

  const handleItemNameBlur = (itemIndex: number, newName: string) => {
    if (!groceryList) return;

    const trimmedName = newName.trim();
    if (!trimmedName) {
      setError('Item name cannot be empty.');
      return;
    }

    const currentName = groceryList.items[itemIndex]?.name;
    if (trimmedName === currentName) {
      return;
    }

    const nextItems = groceryList.items.map((item, index) => (
      index === itemIndex ? { ...item, name: trimmedName } : item
    ));

    void persistItems(nextItems);
  };

  return (
    <div className={styles.page}>
      <section className={styles.panel}>
        <div className={styles.headerRow}>
          <Link href="/myGroceryLists" className={styles.backButton}>Back to lists</Link>
          <h1 className={styles.title}>{groceryList?.name || 'Grocery List'}</h1>
        </div>

        {loading ? (
          <p className={styles.statusText}>Loading grocery list...</p>
        ) : pageError ? (
          <p className={styles.errorText}>{pageError}</p>
        ) : !groceryList ? (
          <p className={styles.errorText}>Grocery list not found.</p>
        ) : (
          <ul className={styles.itemsList}>
            {groceryList.items.map((item, index) => (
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
                  className={styles.deleteButton}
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
        )}
      </section>
    </div>
  );
}
