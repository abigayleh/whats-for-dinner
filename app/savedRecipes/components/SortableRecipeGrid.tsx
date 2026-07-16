"use client";

import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useExitingItems, useFlipGrid } from '../../hooks/useGridAnimation';
import appStyles from '../../styles.module.scss';

interface SortableRecipeGridProps<T> {
  items: T[];
  getKey: (item: T) => string;
  renderCard: (item: T) => ReactNode;
  onReorder?: (nextOrder: T[]) => void;
  reorderEnabled?: boolean;
}

function SortableGridItem({
  id,
  enabled,
  isExiting,
  children,
}: {
  id: string;
  enabled: boolean;
  isExiting: boolean;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !enabled || isExiting,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || undefined,
    opacity: isDragging ? 0 : 1,
    // No touch-action: 'none' — that would block page scroll on touch. The TouchSensor's
    // hold delay decides drag vs. scroll, and prevents default itself once a drag begins.
    cursor: enabled ? 'grab' : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-flip-key={id}
      className={isExiting ? appStyles.cardExiting : appStyles.cardEnter}
      {...(enabled && !isExiting ? attributes : {})}
      {...(enabled && !isExiting ? listeners : {})}
    >
      {children}
    </div>
  );
}

export default function SortableRecipeGrid<T>({
  items,
  getKey,
  renderCard,
  onReorder,
  reorderEnabled = false,
}: SortableRecipeGridProps<T>) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // Hold-to-drag on touch: a normal swipe scrolls the page; a ~250ms press-and-hold
    // (without moving past the tolerance) starts a drag instead of hijacking the scroll.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  );
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const { merged, exitingKeys } = useExitingItems(items, getKey);
  // FLIP would fight dnd-kit for the transform mid-drag.
  const gridRef = useFlipGrid<HTMLDivElement>(!activeKey);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveKey(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveKey(null);
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorder) return;

    const oldIndex = items.findIndex((item) => getKey(item) === active.id);
    const newIndex = items.findIndex((item) => getKey(item) === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorder(arrayMove(items, oldIndex, newIndex));
  };

  const activeItem = items.find((item) => getKey(item) === activeKey) ?? null;

  const grid = (
    <div className={appStyles.cardsGrid} ref={gridRef}>
      {merged.map((item) => {
        const key = getKey(item);
        return (
          <SortableGridItem
            key={key}
            id={key}
            enabled={reorderEnabled}
            isExiting={exitingKeys.has(key)}
          >
            {renderCard(item)}
          </SortableGridItem>
        );
      })}
    </div>
  );

  // Keep the same tree shape either way, so toggling reorderEnabled never remounts cards.
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveKey(null)}
    >
      <SortableContext
        items={merged.filter((item) => !exitingKeys.has(getKey(item))).map(getKey)}
        strategy={rectSortingStrategy}
      >
        {grid}
      </SortableContext>
      <DragOverlay>{activeItem ? renderCard(activeItem) : null}</DragOverlay>
    </DndContext>
  );
}
