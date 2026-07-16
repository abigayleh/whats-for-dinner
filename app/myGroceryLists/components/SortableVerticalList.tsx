"use client";

import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Spread onto whatever element should act as the grip. Drags start only from
// there, so text fields and buttons inside the row keep working.
export type DragHandleProps = Record<string, unknown>;

// 'handle': drag from a small grip (list cards). 'row': the whole row is the
// grip — desktop drags on mouse move, mobile on a 250ms hold (see the sensors).
type DragMode = 'handle' | 'row';

interface SortableVerticalListProps<T> {
  items: T[];
  getKey: (item: T) => string;
  // `isOverlay` marks the floating copy rendered while dragging — it's a duplicate
  // of a still-mounted row, so it must not register refs or other side effects.
  renderItem: (item: T, handleProps: DragHandleProps, isOverlay: boolean) => ReactNode;
  onReorder: (nextOrder: T[]) => void;
  className?: string;
  dragMode?: DragMode;
}

function SortableRow({
  id,
  dragMode,
  children,
}: {
  id: string;
  dragMode: DragMode;
  children: (handleProps: DragHandleProps) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || undefined,
    opacity: isDragging ? 0 : 1,
  };

  // Row mode spreads only the pointer/touch listeners: dnd-kit's `attributes` add
  // role="button" + tabIndex, and putting those on a row that already contains a
  // textarea and buttons is an ARIA anti-pattern (focusable button wrapping
  // focusable controls). Keyboard drag goes with them; send-to-top covers that
  // for items. Handle mode keeps the full attributes on its small dedicated grip.
  const handleProps: DragHandleProps =
    dragMode === 'row'
      ? { ...listeners, ref: setActivatorNodeRef }
      : {
          ...attributes,
          ...listeners,
          ref: setActivatorNodeRef,
          // A tiny handle can disable native touch scroll; a whole-row grip can't,
          // or the list would be unscrollable on a phone (row mode leans on the
          // hold-delay sensor to tell a drag from a scroll instead).
          style: { touchAction: 'none' },
        };

  return (
    <div ref={setNodeRef} style={style} role="listitem">
      {children(handleProps)}
    </div>
  );
}

export default function SortableVerticalList<T>({
  items,
  getKey,
  renderItem,
  onReorder,
  className,
  dragMode = 'handle',
}: SortableVerticalListProps<T>) {
  // Row mode splits mouse (drag on move) from touch (drag on a 250ms hold) so a
  // touch can still scroll the page. No KeyboardSensor: the row deliberately
  // isn't a focusable button (see handleProps), so there's nothing to key off.
  const rowSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  );
  const handleSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // Without this the grip is a focusable role="button" that does nothing on Enter/Space.
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const sensors = dragMode === 'row' ? rowSensors : handleSensors;
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveKey(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((item) => getKey(item) === active.id);
    const newIndex = items.findIndex((item) => getKey(item) === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorder(arrayMove(items, oldIndex, newIndex));
  };

  const activeItem = items.find((item) => getKey(item) === activeKey) ?? null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={(event: DragStartEvent) => setActiveKey(String(event.active.id))}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveKey(null)}
    >
      <SortableContext items={items.map(getKey)} strategy={verticalListSortingStrategy}>
        <div className={className} role="list">
          {items.map((item) => (
            <SortableRow key={getKey(item)} id={getKey(item)} dragMode={dragMode}>
              {(handleProps) => renderItem(item, handleProps, false)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
      {/* Empty handle props: the overlay copy renders the grip but isn't itself draggable. */}
      <DragOverlay>{activeItem ? renderItem(activeItem, {}, true) : null}</DragOverlay>
    </DndContext>
  );
}
