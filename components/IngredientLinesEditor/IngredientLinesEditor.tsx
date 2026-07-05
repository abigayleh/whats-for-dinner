"use client";

import { useEffect, useRef, type CSSProperties } from 'react';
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
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import type { IngredientLine, IngredientLinesEditorState } from '../../app/hooks/useIngredientLinesEditor';
import styles from './styles.module.scss';

interface IngredientLinesEditorProps {
  editor: IngredientLinesEditorState;
}

function resizeTextarea(el: HTMLTextAreaElement | null | undefined) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

// Everything following a header is indented until the next one.
function getIndentFlags(lines: IngredientLine[]): boolean[] {
  let indented = false;
  return lines.map((line) => {
    if (line.isHeader) {
      indented = true;
      return false;
    }
    return indented;
  });
}

interface LineRowProps {
  line: IngredientLine;
  indented: boolean;
  error?: string;
  onUpdateText: (text: string) => void;
  onRemove: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  registerTextarea: (el: HTMLTextAreaElement | null) => void;
}

function LineRow({ line, indented, error, onUpdateText, onRemove, onKeyDown, registerTextarea }: LineRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: line.id });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.lineRow} ${indented ? styles.lineRowIndented : ''}`}
    >
      <button type="button" className={styles.dragHandle} aria-label="Drag to reorder" {...attributes} {...listeners}>
        <DragIndicatorIcon fontSize="small" />
      </button>
      {!line.isHeader && <span className={styles.lineBullet}>•</span>}
      <div className={styles.lineMain}>
        <textarea
          ref={registerTextarea}
          className={`${styles.lineTextarea} ${line.isHeader ? styles.lineTextareaHeader : ''} ${error ? styles.lineTextareaError : ''}`}
          value={line.text}
          placeholder={line.isHeader ? 'Section title (e.g. Cake)' : 'e.g. 1/2 cup flour'}
          rows={1}
          onChange={(event) => {
            onUpdateText(event.target.value);
            resizeTextarea(event.target);
          }}
          onKeyDown={onKeyDown}
        />
        {error && <span className={styles.lineError}>{error}</span>}
      </div>
      <button
        type="button"
        className={styles.lineRemoveButton}
        onClick={onRemove}
        aria-label={line.isHeader ? 'Remove section' : 'Remove ingredient'}
      >
        <DeleteOutlineIcon fontSize="small" />
      </button>
    </div>
  );
}

export default function IngredientLinesEditor({ editor }: IngredientLinesEditorProps) {
  const { lines, updateLine, removeLine, splitLine, deleteAtStart, reorderLines, pendingFocus, clearPendingFocus, errors } =
    editor;
  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const indentFlags = getIndentFlags(lines);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  useEffect(() => {
    textareaRefs.current.forEach(resizeTextarea);
  }, [lines]);

  useEffect(() => {
    if (!pendingFocus) return;
    const id = lines[pendingFocus.index]?.id;
    const el = id ? textareaRefs.current.get(id) : null;
    if (!el) return;
    el.focus();
    el.setSelectionRange(pendingFocus.caret, pendingFocus.caret);
    clearPendingFocus();
  }, [pendingFocus, clearPendingFocus, lines]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    const target = event.currentTarget;

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      splitLine(index, target.selectionStart, target.selectionEnd);
      return;
    }

    if (
      event.key === 'Backspace' &&
      target.selectionStart === 0 &&
      target.selectionEnd === 0 &&
      index > 0
    ) {
      event.preventDefault();
      deleteAtStart(index);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = lines.findIndex((line) => line.id === active.id);
    const newIndex = lines.findIndex((line) => line.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    reorderLines(oldIndex, newIndex);
  };

  return (
    <div className={styles.linesList}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={lines.map((line) => line.id)} strategy={verticalListSortingStrategy}>
          {lines.map((line, index) => (
            <LineRow
              key={line.id}
              line={line}
              indented={indentFlags[index]}
              error={errors[index]}
              onUpdateText={(text) => updateLine(index, text)}
              onRemove={() => removeLine(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              registerTextarea={(el) => {
                if (el) textareaRefs.current.set(line.id, el);
                else textareaRefs.current.delete(line.id);
              }}
            />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}
