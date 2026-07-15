"use client";

import { useRouter } from 'next/navigation';

// Returns to the previous page, falling back to a href when there's no history
// to go back to (a deep link straight into the page).
export function useGoBack(fallbackHref: string) {
  const router = useRouter();

  return () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }

    router.push(fallbackHref);
  };
}
