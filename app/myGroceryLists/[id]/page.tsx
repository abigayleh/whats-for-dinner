"use client";

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Checkbox, IconButton } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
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
  const params = useParams<{ id: string }>();
  const listId = useMemo(() => String(params?.id || '').trim(), [params?.id]);

  const [groceryList, setGroceryList] = useState<GroceryListRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadList = async () => {
      if (!listId) {
        setError('Missing grocery list id.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');
        const response = await fetch(`/api/myGroceryLists/${listId}`);

        if (!response.ok) {
          throw new Error('Failed to load grocery list.');
        }

        const payload = await response.json();
        setGroceryList(payload?.groceryList || null);
      } catch (requestError) {
        console.error('Failed to load grocery list:', requestError);
        setError('Could not load this grocery list.');
      } finally {
        setLoading(false);
      }
    };

    loadList();
  }, [listId]);

  const persistItems = async (items: GroceryListItem[]) => {
    if (!groceryList) return;

    try {
      setSaving(true);
      const response = await fetch(`/api/myGroceryLists/${groceryList.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) {
        throw new Error('Failed to update grocery list items.');
      }

      setGroceryList({ ...groceryList, items });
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
        ) : error ? (
          <p className={styles.errorText}>{error}</p>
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
