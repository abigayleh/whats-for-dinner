"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import type { QuickAddItem } from '../hooks/useQuickAddItems';
import { authedFetch } from '../utils/authedFetch';
import GroceryListItems from './components/GroceryListItems';
import QuickAddModal from './components/QuickAddModal';
import SortableVerticalList from './components/SortableVerticalList';
import styles from './styles.module.scss';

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
  order?: number;
  createdAt?: { seconds?: number };
};

// A list with no `order` yet sorts last (oldest first) until the first drag
// stamps the whole visible set — so existing lists need no backfill.
const sortLists = (records: GroceryListRecord[]) =>
  [...records].sort((a, b) => {
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
  });

export default function MyGroceryListsPage() {
  const queryClient = useQueryClient();
  const { user, getFamilyUserIdsForCurrentUser } = useAuth();
  const [error, setError] = useState('');
  const [deletingListId, setDeletingListId] = useState<string | null>(null);
  const [sortingListId, setSortingListId] = useState<string | null>(null);
  const [expandedListIds, setExpandedListIds] = useState<Set<string>>(new Set());
  // Bumping a list's signal asks its mounted GroceryListItems to sort itself.
  const [sortSignals, setSortSignals] = useState<Record<string, number>>({});
  const [quickAddListId, setQuickAddListId] = useState<string | null>(null);
  // Same hand-off as sorting: the mounted GroceryListItems does the merging.
  const [quickAddRequests, setQuickAddRequests] = useState<
    Record<string, { nonce: number; items: QuickAddItem[] }>
  >({});

  const handleQuickAdd = (listId: string, items: QuickAddItem[]) => {
    setQuickAddRequests((prev) => ({
      ...prev,
      [listId]: { nonce: (prev[listId]?.nonce ?? 0) + 1, items },
    }));
    setQuickAddListId(null);
  };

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

  const listsQueryKey = ['myGroceryLists', { userId: user?.uid || '' }];

  const listsQuery = useQuery({
    queryKey: listsQueryKey,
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
      const response = await authedFetch(`/api/myGroceryLists?${params.toString()}`);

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
      const response = await authedFetch(`/api/myGroceryLists/${encodeURIComponent(normalizedListId)}`, {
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

  // A drop must be on screen in the same React commit as dnd-kit's own state, because
  // dnd-kit measures the drop target in a layout effect. React Query notifies on a
  // microtask — too late, so the card would fly to its old slot and then pop over.
  // This local order wins until the server round-trip lands the same order in cache.
  const [droppedOrder, setDroppedOrder] = useState<string[] | null>(null);

  const lists = useMemo(() => {
    const sorted = sortLists(listsQuery.data || []);
    if (!droppedOrder) return sorted;
    const rank = new Map(droppedOrder.map((id, index) => [id, index]));
    // Stable sort: anything not in the dropped order (added since) keeps its place at the end.
    return [...sorted].sort(
      (a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER)
    );
  }, [listsQuery.data, droppedOrder]);

  const loading = listsQuery.isLoading;
  // Sort failures deliberately stay out of this: pageError replaces the whole
  // list, and a non-fatal sort warning must not blank the page.
  const pageError = error || (listsQuery.isError ? 'Could not load grocery lists.' : '');

  // Optimistic reorder: stamp each list's `order` to its new position, roll back on failure.
  const handleReorderLists = async (nextOrder: GroceryListRecord[]) => {
    const previousLists = listsQuery.data || [];
    const stamped = nextOrder.map((list, index) => ({ ...list, order: index }));
    setDroppedOrder(stamped.map((list) => list.id));
    queryClient.setQueryData(listsQueryKey, stamped);
    setError('');

    try {
      const response = await authedFetch('/api/myGroceryLists/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ orderedIds: stamped.map((list) => list.id) }),
      });

      if (!response.ok) {
        throw new Error('Failed to reorder grocery lists.');
      }
    } catch (requestError) {
      console.error('Failed to reorder grocery lists:', requestError);
      queryClient.setQueryData(listsQueryKey, previousLists);
      setError('Could not save the new list order. Please try again.');
    } finally {
      // Cache now agrees (or was rolled back), so stop overriding it — otherwise a
      // family member's later reorder could never show up.
      setDroppedOrder(null);
    }
  };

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
          <SortableVerticalList
            items={lists}
            getKey={(list) => list.id}
            onReorder={(nextOrder) => void handleReorderLists(nextOrder)}
            className={styles.listGrid}
            renderItem={(list, handleProps) => {
              const isExpanded = expandedListIds.has(list.id);
              const itemCount = list.items.length;

              return (
                <article className={styles.listCard}>
                  <div className={styles.listCardHeader}>
                    <span className={styles.dragHandle} aria-label={`Reorder ${list.name}`} {...handleProps}>
                      <DragIndicatorIcon fontSize="small" />
                    </span>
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
                    {isExpanded && (
                      <div className={styles.listCardActions}>
                        <button
                          type="button"
                          className={styles.listCardAction}
                          onClick={() => setQuickAddListId(list.id)}
                          aria-label={`Quick add items to ${list.name}`}
                          title="Add items you buy regularly"
                        >
                          <PlaylistAddIcon fontSize="small" />
                          Quick add
                        </button>
                        <button
                          type="button"
                          className={styles.listCardAction}
                          onClick={() => {
                            setSortSignals((prev) => ({ ...prev, [list.id]: (prev[list.id] ?? 0) + 1 }));
                          }}
                          disabled={Boolean(sortingListId) || list.items.length === 0}
                          aria-label={`Auto sort ${list.name}`}
                          title="Sort items by grocery store section"
                        >
                          <AutoAwesomeIcon fontSize="small" />
                          {sortingListId === list.id ? 'Sorting...' : 'Auto sort'}
                        </button>
                      </div>
                    )}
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
                    <GroceryListItems
                      list={list}
                      autoSortSignal={sortSignals[list.id] ?? 0}
                      onSortingChange={(isSorting) => setSortingListId(isSorting ? list.id : null)}
                      quickAddRequest={quickAddRequests[list.id]}
                      onQuickAddHandled={() =>
                        setQuickAddRequests(({ [list.id]: _handled, ...rest }) => rest)
                      }
                    />
                  )}
                </article>
              );
            }}
          />
        )}

        <div className={styles.footerActions}>
          <Link href="/addGroceryList" className={styles.addButton}>Add Grocery List</Link>
        </div>
      </section>

      {quickAddListId && (
        <QuickAddModal
          listName={lists.find((list) => list.id === quickAddListId)?.name ?? 'this list'}
          onClose={() => setQuickAddListId(null)}
          onAdd={(items) => handleQuickAdd(quickAddListId, items)}
        />
      )}
    </div>
  );
}
