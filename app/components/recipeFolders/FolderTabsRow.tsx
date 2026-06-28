"use client";

import type { CSSProperties, ReactNode } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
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
  activeKey: string;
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
    transition,
    opacity: isDragging ? 0.6 : 1,
    cursor: reorderEnabled ? 'grab' : undefined,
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

export default function FolderTabsRow({
  items,
  activeKey,
  onSelect,
  reorderEnabled = false,
  onReorder,
  trailing,
}: FolderTabsRowProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorder) return;

    const oldIndex = items.findIndex((item) => item.key === active.id);
    const newIndex = items.findIndex((item) => item.key === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    onReorder(arrayMove(items, oldIndex, newIndex).map((item) => item.key));
  };

  return (
    <div className={styles.folderTabsGroup}>
      <div className={styles.folderTabsItems}>
        {items.length > 0 && <span className={styles.folderTabsLabel}>My Folders</span>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={items.map((item) => item.key)} strategy={horizontalListSortingStrategy}>
            {items.map((item) => (
              <SortableFolderTab
                key={item.key}
                item={item}
                isActive={activeKey === item.key}
                reorderEnabled={reorderEnabled}
                onSelect={onSelect}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>
      {trailing}
    </div>
  );
}
