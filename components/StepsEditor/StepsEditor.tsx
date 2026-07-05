"use client";

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import Image from 'next/image';
import type { EditableStep, StepsEditorState } from '../../app/hooks/useStepsEditor';
import { insertSymbolAtCursor } from '../../app/components/recipeForm/insertSymbolAtCursor';
import styles from './styles.module.scss';

const SYMBOLS = ['°', '°F', '°C'];

interface StepsEditorProps {
  editor: StepsEditorState;
}

function resizeTextarea(el: HTMLTextAreaElement | null | undefined) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

// Step numbers restart after every header, and everything following a header is
// indented until the next one — mirrors how multi-part recipes (Cake, Icing) read.
function getStepLayout(steps: EditableStep[]): Array<{ number: number | null; indented: boolean }> {
  let counter = 0;
  let indented = false;

  return steps.map((step) => {
    if (step.isHeader) {
      counter = 0;
      const layout = { number: null, indented: false };
      indented = true;
      return layout;
    }

    counter += 1;
    return { number: counter, indented };
  });
}

interface StepRowProps {
  step: EditableStep;
  number: number | null;
  indented: boolean;
  error?: string;
  onUpdateText: (text: string) => void;
  onUpdateImage: (imageUrl: string | undefined) => void;
  onRemove: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus: () => void;
  registerTextarea: (el: HTMLTextAreaElement | null) => void;
}

function StepRow({
  step,
  number,
  indented,
  error,
  onUpdateText,
  onUpdateImage,
  onRemove,
  onKeyDown,
  onFocus,
  registerTextarea,
}: StepRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: step.id });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const handleImageFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      onUpdateImage((reader.result as string) || undefined);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.stepRow} ${step.isHeader ? styles.stepRowHeader : ''} ${indented ? styles.stepRowIndented : ''}`}
    >
      <button type="button" className={styles.dragHandle} aria-label="Drag to reorder" {...attributes} {...listeners}>
        <DragIndicatorIcon fontSize="small" />
      </button>
      {!step.isHeader && <span className={styles.stepNumber}>{number})</span>}
      <div className={styles.stepMain}>
        <textarea
          ref={registerTextarea}
          className={`${styles.stepTextarea} ${step.isHeader ? styles.stepTextareaHeader : ''} ${error ? styles.stepTextareaError : ''}`}
          value={step.text}
          placeholder={step.isHeader ? 'Section title (e.g. Cake)' : 'Write this step...'}
          rows={1}
          onChange={(event) => {
            onUpdateText(event.target.value);
            resizeTextarea(event.target);
          }}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
        />
        {error && <span className={styles.stepError}>{error}</span>}
        {step.imageUrl && (
          <div className={styles.stepImagePreview}>
            <Image src={step.imageUrl} alt="" width={120} height={90} unoptimized />
            <button
              type="button"
              className={styles.stepImageRemove}
              onClick={() => onUpdateImage(undefined)}
              aria-label="Remove step image"
            >
              <CloseIcon fontSize="small" />
            </button>
          </div>
        )}
      </div>
      <div className={styles.stepRowActions}>
        {!step.isHeader && (
          <>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleImageFileChange} />
            <button
              type="button"
              className={styles.stepIconButton}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Add image to step"
            >
              <ImageOutlinedIcon fontSize="small" />
            </button>
          </>
        )}
        <button
          type="button"
          className={styles.stepIconButton}
          onClick={onRemove}
          aria-label={step.isHeader ? 'Remove section' : 'Remove step'}
        >
          <DeleteOutlineIcon fontSize="small" />
        </button>
      </div>
    </div>
  );
}

export default function StepsEditor({ editor }: StepsEditorProps) {
  const {
    steps,
    updateStepText,
    updateStepImage,
    removeStep,
    splitStep,
    mergeWithPrevious,
    reorderSteps,
    pendingFocus,
    clearPendingFocus,
    errors,
  } = editor;
  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const [focusedId, setFocusedId] = useState<string | null>(steps[0]?.id ?? null);
  const layout = getStepLayout(steps);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  useEffect(() => {
    textareaRefs.current.forEach(resizeTextarea);
  }, [steps]);

  useEffect(() => {
    if (!pendingFocus) return;
    const id = steps[pendingFocus.index]?.id;
    const el = id ? textareaRefs.current.get(id) : null;
    if (!el) return;
    el.focus();
    el.setSelectionRange(pendingFocus.caret, pendingFocus.caret);
    clearPendingFocus();
  }, [pendingFocus, clearPendingFocus, steps]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    const target = event.currentTarget;

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      splitStep(index, target.selectionStart, target.selectionEnd);
      return;
    }

    if (
      event.key === 'Backspace' &&
      target.selectionStart === 0 &&
      target.selectionEnd === 0 &&
      index > 0
    ) {
      event.preventDefault();
      mergeWithPrevious(index);
    }
  };

  const insertSymbol = (symbol: string) => {
    if (!focusedId) return;
    const textarea = textareaRefs.current.get(focusedId);
    const focusedIndex = steps.findIndex((step) => step.id === focusedId);
    if (focusedIndex === -1) return;

    const currentText = steps[focusedIndex]?.text ?? '';
    const { nextValue, nextCursor } = insertSymbolAtCursor(textarea ?? null, currentText, symbol);
    updateStepText(focusedIndex, nextValue);

    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = steps.findIndex((step) => step.id === active.id);
    const newIndex = steps.findIndex((step) => step.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    reorderSteps(oldIndex, newIndex);
  };

  return (
    <div className={styles.stepsEditor}>
      <div className={styles.stepsList}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={steps.map((step) => step.id)} strategy={verticalListSortingStrategy}>
            {steps.map((step, index) => (
              <StepRow
                key={step.id}
                step={step}
                number={layout[index].number}
                indented={layout[index].indented}
                error={errors[index]}
                onUpdateText={(text) => updateStepText(index, text)}
                onUpdateImage={(imageUrl) => updateStepImage(index, imageUrl)}
                onRemove={() => removeStep(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                onFocus={() => setFocusedId(step.id)}
                registerTextarea={(el) => {
                  if (el) textareaRefs.current.set(step.id, el);
                  else textareaRefs.current.delete(step.id);
                }}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>
      <div className={styles.symbolsFooter}>
        {SYMBOLS.map((symbol) => (
          <button
            key={symbol}
            type="button"
            className={styles.symbolButton}
            onClick={() => insertSymbol(symbol)}
            aria-label={`Insert ${symbol} symbol`}
          >
            {symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
