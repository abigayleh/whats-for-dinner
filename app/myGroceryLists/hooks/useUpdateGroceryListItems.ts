import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../../AuthContext';
import { authedFetch } from '../../utils/authedFetch';

export interface GroceryListItem {
  name: string;
  checked: boolean;
  category?: string;
}

interface CachedList {
  id: string;
  items: GroceryListItem[];
}

// Shared by the row editor and the header's Auto sort so the PATCH and the
// cache write can't drift apart.
export function useUpdateGroceryListItems() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ listId, items }: { listId: string; items: GroceryListItem[] }) => {
      const response = await authedFetch(`/api/myGroceryLists/${listId}`, {
        method: 'PATCH',
        body: JSON.stringify({ items: items.map(({ name, checked, category }) => ({ name, checked, category })) }),
      });

      if (!response.ok) {
        throw new Error('Failed to update grocery list items.');
      }

      // Use the server's copy: it strips blank-named rows, so the cached item
      // count matches what was actually stored.
      const payload = await response.json();
      return (Array.isArray(payload?.items) ? payload.items : items) as GroceryListItem[];
    },
    onSuccess: (savedItems, { listId }) => {
      queryClient.setQueryData(['myGroceryLists', { userId: user?.uid || '' }], (old: CachedList[] | undefined) =>
        (old || []).map((existing) => (existing.id === listId ? { ...existing, items: savedItems } : existing))
      );
    },
  });
}
