"use client";

import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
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
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import styles from '../../savedRecipes/styles.module.scss';

export interface FolderTabItem {
  key: string;
  name: string;
}

interface FolderTabsRowProps {
  items: FolderTabItem[];
  isActive: (key: string) => boolean;
  onSelect: (key: string) => void;
  reorderEnabled?: boolean;
  onReorder?: (orderedKeys: string[]) => void;
  trailing?: ReactNode;
}

function SortableFolderTab({
  item,
  isActive,
  reorderEnabled,
  onSelect,
}: {
  item: FolderTabItem;
  isActive: boolean;
  reorderEnabled: boolean;
  onSelect: (key: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.key,
    disabled: !reorderEnabled,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    // Merge in the base hover/active transitions instead of letting dnd-kit's
    // inline `transition` override them entirely (inline styles win over the class).
    transition: transition ? `${transition}, background-color 0.2s ease, border-color 0.2s ease` : undefined,
    opacity: isDragging ? 0 : 1,
    cursor: reorderEnabled ? 'grab' : undefined,
    touchAction: reorderEnabled ? 'none' : undefined,
  };

  return (
    <button
      ref={setNodeRef}
      style={style}
      type="button"
      className={`${styles.sectionSwitchButton} ${styles.userFolderButton} ${isActive ? styles.sectionSwitchButtonActive : ''}`}
      onClick={() => onSelect(item.key)}
      {...(reorderEnabled ? attributes : {})}
      {...(reorderEnabled ? listeners : {})}
    >
      {reorderEnabled && <DragIndicatorIcon className={styles.tabIcon} fontSize="small" />}
      <FolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
      {item.name}
    </button>
  );
}

function FolderTabPreview({ item }: { item: FolderTabItem }) {
  return (
    <button
      type="button"
      style={{ cursor: 'grabbing' }}
      className={`${styles.sectionSwitchButton} ${styles.userFolderButton}`}
    >
      <DragIndicatorIcon className={styles.tabIcon} fontSize="small" />
      <FolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
      {item.name}
    </button>
  );
}

export default function FolderTabsRow({
  items,
  isActive,
  onSelect,
  reorderEnabled = false,
  onReorder,
  trailing,
}: FolderTabsRowProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const [activeKeyBeingDragged, setActiveKeyBeingDragged] = useState<string | null>(null);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveKeyBeingDragged(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveKeyBeingDragged(null);
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorder) return;

    const oldIndex = items.findIndex((item) => item.key === active.id);
    const newIndex = items.findIndex((item) => item.key === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorder(arrayMove(items, oldIndex, newIndex).map((item) => item.key));
  };

  const draggedItem = items.find((item) => item.key === activeKeyBeingDragged) ?? null;

  return (
    <div className={styles.folderTabsGroup}>
      <div className={styles.folderTabsItems}>
        {items.length > 0 && <span className={styles.folderTabsLabel}>My Folders</span>}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveKeyBeingDragged(null)}
        >
          <SortableContext items={items.map((item) => item.key)} strategy={horizontalListSortingStrategy}>
            {items.map((item) => (
              <SortableFolderTab
                key={item.key}
                item={item}
                isActive={isActive(item.key)}
                reorderEnabled={reorderEnabled}
                onSelect={onSelect}
              />
            ))}
          </SortableContext>
          <DragOverlay>{draggedItem ? <FolderTabPreview item={draggedItem} /> : null}</DragOverlay>
        </DndContext>
      </div>
      {trailing}
    </div>
  );
}
