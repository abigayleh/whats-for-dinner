"use client";

import { useState } from 'react';

export function useFolderOrdering<F extends { id?: string }>(
  folders: F[],
  setFolders: (folders: F[]) => void,
  reorderUserFolders: (orderedFolderIds: string[]) => Promise<void>
) {
  const [isReordering, setIsReordering] = useState(false);

  const reorderFolders = async (nextOrder: F[]) => {
    const previousFolders = folders;
    setFolders(nextOrder);
    setIsReordering(true);
    try {
      await reorderUserFolders(nextOrder.map((folder) => String(folder.id || '')));
    } catch (error) {
      console.error('Error reordering folders:', error);
      setFolders(previousFolders);
      alert('Could not save folder order. Please try again.');
    } finally {
      setIsReordering(false);
    }
  };

  return { reorderFolders, isReordering };
}
