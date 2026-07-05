"use client";

import { useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import type { RecipeStep } from '../savedRecipes/types';
import { normalizeSteps } from '../savedRecipes/types';

export interface PendingFocus {
  index: number;
  caret: number;
}

// id only exists for editor bookkeeping (React/dnd-kit identity) — it's stripped
// before steps get persisted, since RecipeStep itself has no id field.
export interface EditableStep extends RecipeStep {
  id: string;
}

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `step-${Math.random().toString(36).slice(2)}`;
}

export function useStepsEditor() {
  const [steps, setSteps] = useState<EditableStep[]>(() => [{ id: makeId(), text: '' }]);
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});

  const resetSteps = (initial: Array<string | RecipeStep>) => {
    const normalized = normalizeSteps(initial).map((step) => ({ ...step, id: makeId() }));
    setSteps(normalized.length > 0 ? normalized : [{ id: makeId(), text: '' }]);
    setPendingFocus(null);
    setErrors({});
  };

  const updateStepText = (index: number, text: string) => {
    setSteps((prev) => prev.map((step, i) => (i === index ? { ...step, text } : step)));
    setErrors((prev) => {
      if (!(index in prev)) return prev;
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const updateStepImage = (index: number, imageUrl: string | undefined) => {
    setSteps((prev) => prev.map((step, i) => (i === index ? { ...step, imageUrl } : step)));
  };

  const removeStep = (index: number) => {
    setSteps((prev) => {
      const next = prev.filter((_step, i) => i !== index);
      return next.length > 0 ? next : [{ id: makeId(), text: '' }];
    });
  };

  const addSectionHeader = () => {
    setSteps((prev) => {
      const next = [...prev, { id: makeId(), text: '', isHeader: true }];
      setPendingFocus({ index: next.length - 1, caret: 0 });
      return next;
    });
  };

  // Enter key: splits the current step's text at the cursor/selection into two steps.
  // The trailing half is always a normal step, even when splitting a header — a header
  // can't produce a second header this way.
  const splitStep = (index: number, selectionStart: number, selectionEnd: number) => {
    setSteps((prev) => {
      const current = prev[index];
      const before = current.text.slice(0, selectionStart);
      const after = current.text.slice(selectionEnd);
      const next = [...prev];
      next.splice(index, 1, { ...current, text: before }, { id: makeId(), text: after });
      return next;
    });
    setPendingFocus({ index: index + 1, caret: 0 });
  };

  // Backspace at the very start of a step. Headers are always deleted outright (never
  // merged — concatenating a section title into a step, or vice versa, doesn't make
  // sense). Between two normal steps, this merges into the end of the previous one.
  const mergeWithPrevious = (index: number) => {
    if (index <= 0) return;

    const current = steps[index];
    const previous = steps[index - 1];

    if (current.isHeader) {
      setSteps((prev) => prev.filter((_step, i) => i !== index));
      setPendingFocus({ index: index - 1, caret: previous?.text.length ?? 0 });
      return;
    }

    if (previous.isHeader) return;

    setSteps((prev) => {
      const mergedText = previous.text + current.text;
      const next = prev.filter((_step, i) => i !== index);
      next[index - 1] = {
        id: previous.id,
        text: mergedText,
        imageUrl: previous.imageUrl || current.imageUrl,
      };
      return next;
    });
    setPendingFocus({ index: index - 1, caret: previous.text.length });
  };

  // Drag-and-drop reorder — since section membership is purely positional (a step
  // belongs to whichever header precedes it), dragging a step elsewhere in the list is
  // all that's needed to move it into a different section.
  const reorderSteps = (fromIndex: number, toIndex: number) => {
    setSteps((prev) => arrayMove(prev, fromIndex, toIndex));
  };

  const clearPendingFocus = () => setPendingFocus(null);

  // Only called at save time. Blank normal steps are silently dropped; a blank header
  // is a validation error, since an unnamed section doesn't mean anything.
  const validateSteps = (): { steps: RecipeStep[] } | { errors: Record<number, string> } => {
    const nextErrors: Record<number, string> = {};

    steps.forEach((step, index) => {
      if (step.isHeader && !step.text.trim()) {
        nextErrors[index] = 'Enter a section title';
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return { errors: nextErrors };
    }

    setErrors({});
    return {
      steps: steps
        .filter((step) => step.isHeader || step.text.trim())
        .map(({ id, ...step }) => step),
    };
  };

  return {
    steps,
    resetSteps,
    updateStepText,
    updateStepImage,
    removeStep,
    addSectionHeader,
    splitStep,
    mergeWithPrevious,
    reorderSteps,
    pendingFocus,
    clearPendingFocus,
    errors,
    validateSteps,
  };
}

export type StepsEditorState = ReturnType<typeof useStepsEditor>;
