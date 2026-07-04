"use client";

import { useState } from 'react';
import Link from 'next/link';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import GroceryListItems from './components/GroceryListItems';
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
  const queryClient = useQueryClient();
  const { user, getFamilyUserIdsForCurrentUser } = useAuth();
  const [error, setError] = useState('');
  const [deletingListId, setDeletingListId] = useState<string | null>(null);
  const [expandedListIds, setExpandedListIds] = useState<Set<string>>(new Set());

  const toggleExpanded = (listId: string) => {
    setExpandedListIds((prev) => {
      const next = new Set(prev);
      if (next.has(listId)) {
        next.delete(listId);
      } else {
        next.add(listId);
      }
      return next;
    });
  };

  const listsQuery = useQuery({
    queryKey: ['myGroceryLists', { userId: user?.uid || '' }],
    enabled: Boolean(user?.uid),
    queryFn: async () => {
      if (!user?.uid) {
        return [] as GroceryListRecord[];
      }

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
      return (Array.isArray(payload?.groceryLists) ? payload.groceryLists : []) as GroceryListRecord[];
    },
    staleTime: 30 * 1000,
  });

  const deleteListMutation = useMutation({
    mutationFn: async (normalizedListId: string) => {
      const response = await fetch(`/api/myGroceryLists/${encodeURIComponent(normalizedListId)}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete grocery list.');
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['myGroceryLists'] });
    },
  });

  const lists = listsQuery.data || [];
  const loading = listsQuery.isLoading;
  const pageError = error || (listsQuery.isError ? 'Could not load grocery lists.' : '');

  const handleDeleteList = async (listId: string) => {
    const normalizedListId = String(listId || '').trim();
    if (!normalizedListId || deletingListId) return;

    setDeletingListId(normalizedListId);
    setError('');

    try {
      await deleteListMutation.mutateAsync(normalizedListId);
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
        ) : pageError ? (
          <p className={styles.errorText}>{pageError}</p>
        ) : lists.length === 0 ? (
          <p className={styles.statusText}>No grocery lists yet.</p>
        ) : (
          <div className={styles.listGrid}>
            {lists.map((list) => {
              const isExpanded = expandedListIds.has(list.id);
              const itemCount = list.items.length;

              return (
                <article key={list.id} className={styles.listCard}>
                  <div className={styles.listCardHeader}>
                    <button
                      type="button"
                      className={styles.listCardLink}
                      onClick={() => toggleExpanded(list.id)}
                      aria-label={isExpanded ? `Collapse ${list.name}` : `Expand ${list.name}`}
                      aria-expanded={isExpanded}
                    >
                      <ExpandMoreIcon className={isExpanded ? styles.expandIconOpen : ''} fontSize="small" />
                      <span className={styles.listCardLinkText}>
                        <h2 className={styles.listName}>{list.name}</h2>
                        <span className={styles.listItemCount}>{itemCount} item{itemCount === 1 ? '' : 's'}</span>
                      </span>
                    </button>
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
                  </div>
                  {isExpanded && (
                    itemCount === 0 ? (
                      <p className={styles.statusText}>No items yet.</p>
                    ) : (
                      <GroceryListItems list={list} />
                    )
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className={styles.footerActions}>
          <Link href="/addGroceryList" className={styles.addButton}>Add Grocery List</Link>
        </div>
      </section>
    </div>
  );
}
