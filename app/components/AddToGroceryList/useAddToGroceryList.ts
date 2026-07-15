import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../AuthContext';
import { useGroceryLists } from '../../hooks/useGroceryLists';
import {
  ingredientToLine,
  lineToIngredient,
  mergeIngredientsIntoItems,
  type MergeableIngredient,
} from '../../utils/groceryItemMerge';

export const NEW_LIST_OPTION = '__new__';

interface UseAddToGroceryListParams {
  open: boolean;
  ingredients: MergeableIngredient[];
  baseServings: number;
  initialServings: number;
  onClose: () => void;
}

export function useAddToGroceryList({
  open,
  ingredients,
  baseServings,
  initialServings,
  onClose,
}: UseAddToGroceryListParams) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const listsQuery = useGroceryLists(open);
  const lists = useMemo(() => listsQuery.data || [], [listsQuery.data]);

  const [selectedListId, setSelectedListId] = useState('');
  const [newListName, setNewListName] = useState('');
  const [servings, setServings] = useState(initialServings);
  const [excludedIndexes, setExcludedIndexes] = useState<Set<number>>(new Set());
  // Only holds rows the user actually typed in; the rest derive from the recipe.
  const [editedLines, setEditedLines] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Reopening starts clean rather than inheriting the previous run's selections.
  useEffect(() => {
    if (!open) return;
    setServings(initialServings > 0 ? initialServings : 1);
    setExcludedIndexes(new Set());
    setEditedLines({});
    setNewListName('');
    setError('');
    setSelectedListId('');
  }, [open, initialServings]);

  // Default to the first list once loaded, or straight to "new list" when there are none.
  // Keyed on isSuccess, not isLoading: the fetch only starts when the modal opens, so there's
  // a render where nothing is loading yet and `lists` is still empty.
  useEffect(() => {
    if (!open || selectedListId || !listsQuery.isSuccess) return;
    setSelectedListId(lists.length > 0 ? lists[0].id : NEW_LIST_OPTION);
  }, [open, selectedListId, lists, listsQuery.isSuccess]);

  const multiplier = useMemo(() => {
    const base = Number(baseServings) > 0 ? Number(baseServings) : 1;
    const target = Number(servings) > 0 ? Number(servings) : base;
    return target / base;
  }, [baseServings, servings]);

  const scaledIngredients = useMemo(
    () =>
      ingredients.map((ingredient) => ({
        ...ingredient,
        quantity:
          ingredient.quantity === null || !Number.isFinite(ingredient.quantity)
            ? null
            : ingredient.quantity * multiplier,
      })),
    [ingredients, multiplier]
  );

  const lines = useMemo(
    () => scaledIngredients.map((ingredient, index) => editedLines[index] ?? ingredientToLine(ingredient)),
    [scaledIngredients, editedLines]
  );

  // An untouched row keeps its structured data rather than round-tripping through
  // text, so rescaling can't drift on the fraction formatting. Blank rows drop out.
  const selectedIngredients = useMemo(
    () =>
      scaledIngredients
        .map((ingredient, index) => {
          if (excludedIndexes.has(index)) return null;
          const edited = editedLines[index];
          return edited === undefined ? ingredient : lineToIngredient(edited);
        })
        .filter((ingredient): ingredient is MergeableIngredient => ingredient !== null),
    [scaledIngredients, excludedIndexes, editedLines]
  );

  const canSubmit = selectedIngredients.length > 0 && Boolean(selectedListId);

  // Servings recomputes every line from the recipe, so edits can't survive it.
  // Guarded on an actual change: clamping at 1 must not silently wipe them.
  const adjustServings = (delta: number) => {
    const next = Math.max(1, servings + delta);
    if (next === servings) return;
    setServings(next);
    setEditedLines({});
  };

  const editLine = (index: number, value: string) =>
    setEditedLines((prev) => ({ ...prev, [index]: value }));

  const toggleIngredient = (index: number) => {
    setExcludedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const createListWithItems = async (name: string, itemNames: string[]) => {
    const response = await fetch('/api/myGroceryLists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user?.uid, name, items: itemNames }),
    });
    if (!response.ok) throw new Error('Failed to create grocery list.');
  };

  const patchListItems = async (listId: string, items: { name: string; checked: boolean }[]) => {
    const response = await fetch(`/api/myGroceryLists/${encodeURIComponent(listId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!response.ok) throw new Error('Failed to update grocery list.');
  };

  const handleAdd = async () => {
    if (!canSubmit || isSaving) return;

    const isNewList = selectedListId === NEW_LIST_OPTION;
    const trimmedName = newListName.trim();

    if (isNewList && !trimmedName) {
      setError('Enter a name for the new list.');
      return;
    }

    setError('');
    setIsSaving(true);

    try {
      if (isNewList) {
        // A brand new list has nothing to merge against, but this still collapses
        // duplicate ingredients within the recipe itself.
        const merged = mergeIngredientsIntoItems([], selectedIngredients);
        await createListWithItems(trimmedName, merged.map((item) => item.name));
      } else {
        const list = lists.find((candidate) => candidate.id === selectedListId);
        if (!list) {
          setError('That grocery list is no longer available.');
          return;
        }
        const merged = mergeIngredientsIntoItems(list.items || [], selectedIngredients);
        await patchListItems(list.id, merged);
      }

      await queryClient.invalidateQueries({ queryKey: ['myGroceryLists'] });
      onClose();
    } catch (requestError) {
      console.error('Failed to add ingredients to grocery list:', requestError);
      setError('Could not add to grocery list. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    lists,
    isLoadingLists: listsQuery.isLoading,
    selectedListId,
    setSelectedListId,
    newListName,
    setNewListName,
    servings,
    adjustServings,
    lines,
    editLine,
    excludedIndexes,
    selectedCount: selectedIngredients.length,
    toggleIngredient,
    error,
    isSaving,
    canSubmit,
    handleAdd,
  };
}
