"use client";

import { useState } from 'react';
import { useToast } from '../../ToastContext';

export function useListOrdering<T>(
  list: T[],
  setList: (list: T[]) => void,
  persist: (orderedList: T[]) => Promise<void>
) {
  const [isReordering, setIsReordering] = useState(false);
  const { showToast } = useToast();

  const reorder = async (nextOrder: T[]) => {
    const previousList = list;
    setList(nextOrder);
    setIsReordering(true);
    try {
      await persist(nextOrder);
    } catch (error) {
      console.error('Error reordering list:', error);
      setList(previousList);
      showToast('Could not save the new order. Please try again.');
    } finally {
      setIsReordering(false);
    }
  };

  return { reorder, isReordering };
}
