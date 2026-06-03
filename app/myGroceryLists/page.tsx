"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useAuth } from '../AuthContext';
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

export default function MyGroceryListsPage() {
  const { user, getFamilyUserIdsForCurrentUser } = useAuth();
  const [lists, setLists] = useState<GroceryListRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingListId, setDeletingListId] = useState<string | null>(null);

  useEffect(() => {
    const hydrateLists = async () => {
      if (!user?.uid) {
        setLists([]);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        const familyUserIds = await getFamilyUserIdsForCurrentUser();
        const normalizedUserIds = Array.from(new Set(
          [user.uid, ...(Array.isArray(familyUserIds) ? familyUserIds : [])]
            .map((id) => String(id || '').trim())
            .filter((id) => id.length > 0)
        ));

        const params = new URLSearchParams({ userIds: normalizedUserIds.join(',') });
        const response = await fetch(`/api/myGroceryLists?${params.toString()}`);

        if (!response.ok) {
          throw new Error('Failed to load grocery lists.');
        }

        const payload = await response.json();
        const nextLists = Array.isArray(payload?.groceryLists) ? payload.groceryLists : [];
        setLists(nextLists as GroceryListRecord[]);
      } catch (requestError) {
        console.error('Failed to load grocery lists:', requestError);
        setError('Could not load grocery lists.');
      } finally {
        setLoading(false);
      }
    };

    hydrateLists();
  }, [user?.uid, getFamilyUserIdsForCurrentUser]);

  const handleDeleteList = async (listId: string) => {
    const normalizedListId = String(listId || '').trim();
    if (!normalizedListId || deletingListId) return;

    setDeletingListId(normalizedListId);
    setError('');

    try {
      const response = await fetch(`/api/myGroceryLists/${encodeURIComponent(normalizedListId)}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete grocery list.');
      }

      setLists((prev) => prev.filter((list) => list.id !== normalizedListId));
    } catch (requestError) {
      console.error('Failed to delete grocery list:', requestError);
      setError('Could not delete grocery list. Please try again.');
    } finally {
      setDeletingListId(null);
    }
  };

  return (
    <div className={styles.page}>
      <section className={styles.panel}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>My Grocery Lists</h1>
        </div>

        {loading ? (
          <p className={styles.statusText}>Loading grocery lists...</p>
        ) : error ? (
          <p className={styles.errorText}>{error}</p>
        ) : lists.length === 0 ? (
          <p className={styles.statusText}>No grocery lists yet.</p>
        ) : (
          <div className={styles.listGrid}>
            {lists.map((list) => (
              <article key={list.id} className={styles.listCard}>
                <Link href={`/myGroceryLists/${list.id}`} className={styles.listCardLink}>
                  <h2 className={styles.listName}>{list.name}</h2>
                </Link>
                <button
                  type="button"
                  className={styles.deleteButton}
                  onClick={() => {
                    void handleDeleteList(list.id);
                  }}
                  disabled={Boolean(deletingListId)}
                  aria-label={`Delete ${list.name}`}
                  title="Delete grocery list"
                >
                  <DeleteOutlineIcon fontSize="small" />
                </button>
              </article>
            ))}
          </div>
        )}

        <div className={styles.footerActions}>
          <Link href="/addGroceryList" className={styles.addButton}>Add Grocery List</Link>
        </div>
      </section>
    </div>
  );
}
