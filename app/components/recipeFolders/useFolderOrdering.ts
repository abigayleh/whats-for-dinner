"use client";

import { useState } from 'react';
import { useToast } from '../../ToastContext';

export function useFolderOrdering<F extends { id?: string; order?: number }>(
  folders: F[],
  setFolders: (folders: F[]) => void,
  reorderUserFolders: (orderedFolderIds: string[]) => Promise<void>
) {
  const [isReordering, setIsReordering] = useState(false);
  const { showToast } = useToast();

  const reorderFolders = async (nextOrder: F[]) => {
    const previousFolders = folders;
    // Stamp each folder's `order` field to match its new position — the visible list is
    // re-sorted by `order` on every render, so reordering the array alone gets undone instantly.
    const stampedOrder = nextOrder.map((folder, index) => ({ ...folder, order: index }));
    setFolders(stampedOrder);
    setIsReordering(true);
    try {
      await reorderUserFolders(stampedOrder.map((folder) => String(folder.id || '')));
    } catch (error) {
      console.error('Error reordering folders:', error);
      setFolders(previousFolders);
      showToast('Could not save folder order. Please try again.');
    } finally {
      setIsReordering(false);
    }
  };

  return { reorderFolders, isReordering };
}
