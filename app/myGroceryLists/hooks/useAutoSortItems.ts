import { useState } from 'react';

import { useAuth } from '../../AuthContext';
import { categorizeLocally, sortItemsByCategory, type GroceryCategory } from '../../utils/groceryCategories';
import { extractItemName } from '../../utils/groceryItemMerge';

interface SortableItem {
  name: string;
  category?: string;
}

interface CategoryResponse {
  categories: Map<string, GroceryCategory>;
  warning: string;
}

// Must match MAX_NAMES in the route: asking for more would drop the tail and
// silently label it "Other".
const MAX_NAMES_PER_REQUEST = 100;

// The remote call is the only slow part, so remember its answers for the tab's
// lifetime: re-sorting a list, or sorting a second one, costs nothing.
const remoteCache = new Map<string, GroceryCategory>();

// One key for lookup, cache, and request, so "Tofu" and "tofu" can't disagree.
const bareKey = (line: string) => extractItemName(line).toLowerCase();

async function fetchCategories(names: string[], token: string): Promise<CategoryResponse> {
  const response = await fetch('/api/groceryCategories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ names }),
  });

  if (!response.ok) throw new Error('Failed to categorise grocery items.');

  const payload = await response.json();
  return {
    // Object.entries drops inherited keys, so an item named "constructor"
    // can't resolve to Object.prototype.constructor.
    categories: new Map(Object.entries(payload?.categories || {})) as Map<string, GroceryCategory>,
    warning: String(payload?.warning || ''),
  };
}

async function resolveCategories(
  lines: string[],
  token: string
): Promise<{ resolved: Map<string, GroceryCategory>; warning: string }> {
  const resolved = new Map<string, GroceryCategory>();
  const unresolved: string[] = [];

  lines.forEach((line) => {
    const known = categorizeLocally(extractItemName(line)) ?? remoteCache.get(bareKey(line));
    if (known) resolved.set(line, known);
    else unresolved.push(line);
  });

  if (unresolved.length === 0) return { resolved, warning: '' };

  const pending = Array.from(new Set(unresolved.map(bareKey)));
  const remote = new Map<string, GroceryCategory>();
  let warning = '';

  for (let index = 0; index < pending.length; index += MAX_NAMES_PER_REQUEST) {
    const batch = await fetchCategories(pending.slice(index, index + MAX_NAMES_PER_REQUEST), token);
    batch.categories.forEach((category, name) => remote.set(name.toLowerCase(), category));
    warning = warning || batch.warning;
  }

  unresolved.forEach((line) => {
    const category = remote.get(bareKey(line));
    // Nothing could place this, so leave it unlabelled: it gets no chip and
    // sorts last. Not caching the miss also keeps an outage from sticking.
    if (!category) return;
    remoteCache.set(bareKey(line), category);
    resolved.set(line, category);
  });

  return { resolved, warning };
}

export function useAutoSortItems() {
  const { user } = useAuth();
  const [isSorting, setIsSorting] = useState(false);
  const [sortError, setSortError] = useState('');

  const autoSort = async <T extends SortableItem>(items: T[]): Promise<T[] | null> => {
    setIsSorting(true);
    setSortError('');

    try {
      const token = (await user?.getIdToken()) || '';
      if (!token) {
        setSortError('Please sign in to auto sort.');
        return null;
      }

      const named = items.map((item) => item.name.trim()).filter((name) => name.length > 0);
      const { resolved, warning } = await resolveCategories(named, token);
      if (warning) setSortError(warning);

      // Always overwrite, never merge: an item renamed since the last sort must
      // lose its old label rather than keep a chip describing the old text.
      const labeled = items.map((item) => ({ ...item, category: resolved.get(item.name.trim()) }));

      return sortItemsByCategory(labeled);
    } catch (error) {
      console.error('Failed to auto sort grocery items:', error);
      setSortError('Could not auto sort this list. Please try again.');
      return null;
    } finally {
      setIsSorting(false);
    }
  };

  return { autoSort, isSorting, sortError };
}
