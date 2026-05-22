"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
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

  return (
    <div className={styles.page}>
      <section className={styles.panel}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>My Grocery Lists</h1>
          <Link href="/addGroceryList" className={styles.addButton}>Add Grocery List</Link>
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
              <Link key={list.id} href={`/myGroceryLists/${list.id}`} className={styles.listCardLink}>
                <article className={styles.listCard}>
                <h2 className={styles.listName}>{list.name}</h2>
                <ul className={styles.itemsList}>
                  {(Array.isArray(list.items) ? list.items : []).map((item, index) => (
                    <li key={`${list.id}-${item.name}-${index}`}>{item.name}</li>
                  ))}
                </ul>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
