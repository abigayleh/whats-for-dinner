"use client";

import { useAuth } from '../AuthContext';

// Saved Recipes renders from a per-user sessionStorage snapshot — drop it after any
// recipe write, or the list shows stale data on the way back.
export function useClearSavedRecipesCache() {
  const { user } = useAuth();

  return () => {
    if (typeof window !== 'undefined' && user?.uid) {
      sessionStorage.removeItem(`savedRecipesCache:${user.uid}`);
    }
  };
}
