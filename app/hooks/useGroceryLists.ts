import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import { authedFetch } from '../utils/authedFetch';
import type { GroceryItem } from '../utils/groceryItemMerge';

export interface GroceryListRecord {
  id: string;
  name: string;
  userId: string;
  items: GroceryItem[];
  order?: number;
  createdAt?: { seconds?: number };
}

export function useGroceryLists(enabled = true) {
  const { user, getFamilyUserIdsForCurrentUser } = useAuth();

  return useQuery({
    queryKey: ['myGroceryLists', { userId: user?.uid || '' }],
    enabled: enabled && Boolean(user?.uid),
    queryFn: async () => {
      if (!user?.uid) {
        return [] as GroceryListRecord[];
      }

      const familyUserIds = await getFamilyUserIdsForCurrentUser();
      const normalizedUserIds = Array.from(new Set(
        [user.uid, ...(Array.isArray(familyUserIds) ? familyUserIds : [])]
          .map((id: string) => String(id || '').trim())
          .filter((id: string) => id.length > 0)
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
}
