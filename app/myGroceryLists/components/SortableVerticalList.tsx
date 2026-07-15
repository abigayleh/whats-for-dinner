"use client";

import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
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

interface SortableVerticalListProps<T> {
  items: T[];
  getKey: (item: T) => string;
  // `isOverlay` marks the floating copy rendered while dragging — it's a duplicate
  // of a still-mounted row, so it must not register refs or other side effects.
  renderItem: (item: T, handleProps: DragHandleProps, isOverlay: boolean) => ReactNode;
  onReorder: (nextOrder: T[]) => void;
  className?: string;
}

function SortableRow({
  id,
  children,
}: {
  id: string;
  children: (handleProps: DragHandleProps) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || undefined,
    opacity: isDragging ? 0 : 1,
  };

  const handleProps: DragHandleProps = {
    ...attributes,
    ...listeners,
    ref: setActivatorNodeRef,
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
}: SortableVerticalListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // Without this the grip is a focusable role="button" that does nothing on Enter/Space.
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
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
            <SortableRow key={getKey(item)} id={getKey(item)}>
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
