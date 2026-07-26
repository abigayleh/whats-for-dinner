import { useCallback, useState } from 'react';

// Ephemeral tick-off state for a recipe's ingredient rows: a set of checked keys.
// Deliberately not persisted — reloading or leaving the page clears it.
export function useCheckedIngredients<K extends string | number>() {
  const [checked, setChecked] = useState<Set<K>>(new Set());

  const toggle = useCallback((key: K) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const isChecked = useCallback((key: K) => checked.has(key), [checked]);

  return { isChecked, toggle };
}
