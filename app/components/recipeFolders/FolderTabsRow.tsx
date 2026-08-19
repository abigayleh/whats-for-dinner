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
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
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
  expandedKey?: string | null;
  renderActions?: (item: FolderTabItem) => ReactNode;
  // Pass null to drop the row heading — subfolder rows sit under their parent and don't need one.
  label?: string | null;
  leading?: ReactNode;
  className?: string;
}

function SortableFolderTab({
  item,
  isActive,
  reorderEnabled,
  onSelect,
  isExpanded,
  renderActions,
}: {
  item: FolderTabItem;
  isActive: boolean;
  reorderEnabled: boolean;
  onSelect: (key: string) => void;
  isExpanded: boolean;
  renderActions?: (item: FolderTabItem) => ReactNode;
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
    // No touch-action: 'none' — the TouchSensor's hold delay decides drag vs. scroll,
    // so a normal swipe still scrolls the tab row on touch.
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid="folder-tab"
      data-folder-key={item.key}
      className={`${styles.sectionSwitchButton} ${styles.userFolderButton} ${isActive ? styles.sectionSwitchButtonActive : ''}`}
      {...(reorderEnabled ? attributes : {})}
      {...(reorderEnabled ? listeners : {})}
    >
      <button type="button" className={styles.folderTabSelectButton} onClick={() => onSelect(item.key)}>
        <FolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
        {item.name}
      </button>
      {renderActions && (
        <div className={`${styles.folderTabActions} ${isExpanded ? styles.folderTabActionsOpen : ''}`}>
          {isExpanded ? renderActions(item) : null}
        </div>
      )}
    </div>
  );
}

function FolderTabPreview({ item }: { item: FolderTabItem }) {
  return (
    <button
      type="button"
      style={{ cursor: 'grabbing' }}
      className={`${styles.sectionSwitchButton} ${styles.userFolderButton}`}
    >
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
  expandedKey = null,
  renderActions,
  label = 'My Folders',
  leading,
  className,
}: FolderTabsRowProps) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // Hold-to-drag on touch so swiping the tab row scrolls instead of grabbing a chip.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  );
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
    <div className={`${styles.folderTabsGroup} ${className || ''}`}>
      <div className={styles.folderTabsItems}>
        {label && items.length > 0 && <span className={styles.folderTabsLabel}>{label}</span>}
        {leading}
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
                isExpanded={item.key === expandedKey}
                renderActions={renderActions}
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
