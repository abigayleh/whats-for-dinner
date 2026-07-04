"use client";

import { useState } from 'react';

export function useListOrdering<T>(
  list: T[],
  setList: (list: T[]) => void,
  persist: (orderedList: T[]) => Promise<void>
) {
  const [isReordering, setIsReordering] = useState(false);

  const reorder = async (nextOrder: T[]) => {
    const previousList = list;
    setList(nextOrder);
    setIsReordering(true);
    try {
      await persist(nextOrder);
    } catch (error) {
      console.error('Error reordering list:', error);
      setList(previousList);
      alert('Could not save the new order. Please try again.');
    } finally {
      setIsReordering(false);
    }
  };

  return { reorder, isReordering };
}
