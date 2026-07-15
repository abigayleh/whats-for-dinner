'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../AuthContext';
import { authedFetch } from '../utils/authedFetch';

export interface QuickAddItem {
  /** A grocery line, same shape as a list item: "Milk (2 gallons)". */
  name: string;
  category?: string;
}

const readItems = async (response: Response): Promise<QuickAddItem[]> => {
  if (!response.ok) throw new Error('Quick add request failed.');
  const payload = await response.json();
  return Array.isArray(payload?.items) ? payload.items : [];
};

export function useQuickAddItems(enabled: boolean) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['quickAddItems', { userId: user?.uid || '' }];

  const itemsQuery = useQuery({
    queryKey,
    enabled: enabled && Boolean(user?.uid),
    staleTime: 30 * 1000,
    queryFn: () => authedFetch('/api/quickAddItems').then(readItems),
  });

  const saveMutation = useMutation({
    mutationFn: (items: QuickAddItem[]) =>
      authedFetch('/api/quickAddItems', { method: 'PUT', body: JSON.stringify({ items }) }).then(readItems),
    // Trust the server's normalized copy over what we sent — it strips blank
    // names and drops categories it doesn't recognise.
    onSuccess: (items) => queryClient.setQueryData(queryKey, items),
  });

  return {
    items: itemsQuery.data ?? [],
    isLoading: itemsQuery.isLoading,
    isError: itemsQuery.isError,
    save: saveMutation.mutateAsync,
  };
}
