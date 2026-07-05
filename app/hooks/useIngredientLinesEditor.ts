"use client";

import { useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { parseIngredientLine, formatIngredientLine } from '../utils/parseIngredientLine';
import type { CustomRecipeIngredient, IngredientSectionMarker } from '../savedRecipes/types';

export interface IngredientLine {
  id: string;
  text: string;
  isHeader?: boolean;
}

export interface PendingFocus {
  index: number;
  caret: number;
}

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `line-${Math.random().toString(36).slice(2)}`;
}

// Builds the interleaved editor line list from a saved recipe's flat ingredients array
// plus its section markers — the inverse of validateAndParse below.
export function hydrateIngredientLines(
  ingredients: CustomRecipeIngredient[],
  sections: IngredientSectionMarker[] | undefined
): IngredientLine[] {
  const markers = [...(sections || [])].sort((a, b) => a.startIndex - b.startIndex);
  const lines: IngredientLine[] = [];

  ingredients.forEach((ingredient, index) => {
    const marker = markers.find((section) => section.startIndex === index);
    if (marker) {
      lines.push({ id: makeId(), text: marker.title, isHeader: true });
    }
    lines.push({ id: makeId(), text: formatIngredientLine(ingredient) });
  });

  return lines;
}

export function useIngredientLinesEditor() {
  const [lines, setLines] = useState<IngredientLine[]>(() => [{ id: makeId(), text: '' }]);
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});

  const resetLines = (initial: IngredientLine[]) => {
    setLines(initial.length > 0 ? initial : [{ id: makeId(), text: '' }]);
    setPendingFocus(null);
    setErrors({});
  };

  const updateLine = (index: number, text: string) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, text } : line)));
    setErrors((prev) => {
      if (!(index in prev)) return prev;
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const removeLine = (index: number) => {
    setLines((prev) => {
      const next = prev.filter((_line, i) => i !== index);
      return next.length > 0 ? next : [{ id: makeId(), text: '' }];
    });
  };

  const addSectionHeader = () => {
    setLines((prev) => {
      const next = [...prev, { id: makeId(), text: '', isHeader: true }];
      setPendingFocus({ index: next.length - 1, caret: 0 });
      return next;
    });
  };

  // Enter key: splits the current line's text at the cursor/selection into two lines.
  // The trailing half is always a normal ingredient line, even when splitting a header.
  const splitLine = (index: number, selectionStart: number, selectionEnd: number) => {
    setLines((prev) => {
      const current = prev[index];
      const before = current.text.slice(0, selectionStart);
      const after = current.text.slice(selectionEnd);
      const next = [...prev];
      next.splice(index, 1, { ...current, text: before }, { id: makeId(), text: after });
      return next;
    });
    setPendingFocus({ index: index + 1, caret: 0 });
  };

  // Backspace at the very start of a line. Headers are always deleted outright (never
  // merged — concatenating a section title into an ingredient, or vice versa, doesn't
  // make sense). Between two normal lines, this deletes the current line outright too,
  // same as before headers existed.
  const deleteAtStart = (index: number) => {
    if (index <= 0) return;
    if (!lines[index].isHeader && lines[index - 1].isHeader) return;

    setLines((prev) => prev.filter((_line, i) => i !== index));
    setPendingFocus({ index: index - 1, caret: lines[index - 1]?.text.length ?? 0 });
  };

  // Drag-and-drop reorder — since section membership is purely positional (an
  // ingredient belongs to whichever header precedes it), dragging a line elsewhere in
  // the list is all that's needed to move it into a different section.
  const reorderLines = (fromIndex: number, toIndex: number) => {
    setLines((prev) => arrayMove(prev, fromIndex, toIndex));
  };

  const clearPendingFocus = () => setPendingFocus(null);

  // Only called at save time. Blank ingredient lines are silently dropped; a blank
  // header is a validation error, since an unnamed section doesn't mean anything.
  const validateAndParse = ():
    | { ingredients: CustomRecipeIngredient[]; sections: IngredientSectionMarker[] }
    | { errors: Record<number, string> } => {
    const nextErrors: Record<number, string> = {};
    const ingredients: CustomRecipeIngredient[] = [];
    const sections: IngredientSectionMarker[] = [];

    lines.forEach((line, index) => {
      if (line.isHeader) {
        if (!line.text.trim()) {
          nextErrors[index] = 'Enter a section title';
        } else {
          sections.push({ title: line.text.trim(), startIndex: ingredients.length });
        }
        return;
      }

      if (!line.text.trim()) return;

      const result = parseIngredientLine(line.text);
      if ('error' in result) {
        nextErrors[index] = result.error.message;
      } else {
        ingredients.push(result.data);
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return { errors: nextErrors };
    }

    setErrors({});
    return { ingredients, sections };
  };

  return {
    lines,
    resetLines,
    updateLine,
    removeLine,
    addSectionHeader,
    splitLine,
    deleteAtStart,
    reorderLines,
    pendingFocus,
    clearPendingFocus,
    errors,
    validateAndParse,
  };
}

export type IngredientLinesEditorState = ReturnType<typeof useIngredientLinesEditor>;
