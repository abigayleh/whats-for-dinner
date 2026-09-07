"use client";

import { useEffect, useRef, type CSSProperties } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Tooltip } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { FolderWithResolvedRecipes } from '../types';
import styles from '../styles.module.scss';

export interface FolderTreeHandlers {
  isActive: (folder: FolderWithResolvedRecipes) => boolean;
  isExpanded: (folderId: string) => boolean;
  onToggleExpand: (folderId: string) => void;
  onSelect: (folder: FolderWithResolvedRecipes) => void;
  childrenOf: (folderId: string) => FolderWithResolvedRecipes[];
  descendantCount: (folderId: string) => number;
  renamingId: string | null;
  onStartRename: (folderId: string) => void;
  onCommitRename: (folder: FolderWithResolvedRecipes, name: string) => void;
  onCancelRename: () => void;
  onAddSubfolder: (parentId: string) => void;
  onDelete: (folder: FolderWithResolvedRecipes) => void;
  reorderEnabled: boolean;
}

interface FolderTreeItemProps {
  folder: FolderWithResolvedRecipes;
  depth: number;
  handlers: FolderTreeHandlers;
}

export default function FolderTreeItem({ folder, depth, handlers }: FolderTreeItemProps) {
  const folderId = String(folder.id || '');
  const children = handlers.childrenOf(folderId);
  const expanded = handlers.isExpanded(folderId);
  const active = handlers.isActive(folder);
  const renaming = handlers.renamingId === folderId;
  const nested = handlers.descendantCount(folderId);
  const inputRef = useRef<HTMLInputElement>(null);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: folderId,
    disabled: !handlers.reorderEnabled || renaming,
  });

  useEffect(() => {
    if (renaming) inputRef.current?.select();
  }, [renaming]);

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || undefined,
    opacity: isDragging ? 0.4 : 1,
  };

  const commit = () => {
    const value = inputRef.current?.value ?? '';
    handlers.onCommitRename(folder, value);
  };

  return (
    <div ref={setNodeRef} style={style} className={styles.treeItem}>
      <div
        className={`${styles.treeRow} ${active ? styles.treeRowActive : ''}`}
        data-testid="folder-tab"
        data-folder-name={folder.name}
        {...(handlers.reorderEnabled && !renaming ? attributes : {})}
        {...(handlers.reorderEnabled && !renaming ? listeners : {})}
      >
        {children.length > 0 ? (
          <button
            type="button"
            className={`${styles.treeTwisty} ${expanded ? styles.treeTwistyOpen : ''}`}
            onClick={() => handlers.onToggleExpand(folderId)}
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${folder.name}`}
          >
            <ChevronRightIcon fontSize="small" />
          </button>
        ) : (
          <span className={styles.treeTwistySpacer} aria-hidden="true" />
        )}

        {renaming ? (
          <input
            ref={inputRef}
            className={styles.treeRenameInput}
            defaultValue={folder.name}
            aria-label={`Rename ${folder.name}`}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit();
              if (event.key === 'Escape') handlers.onCancelRename();
            }}
          />
        ) : (
          <>
            <button
              type="button"
              className={styles.treeSelectButton}
              onClick={() => handlers.onSelect(folder)}
              aria-current={active ? 'true' : undefined}
            >
              <FolderOutlinedIcon className={styles.treeIcon} fontSize="small" />
              <span className={styles.treeLabel}>{folder.name}</span>
            </button>
            <span className={styles.treeCount}>
              {folder.resolvedRecipes.length}
              {nested > 0 && <span className={styles.treeCountNested}> +{nested}</span>}
            </span>
          </>
        )}

        {/* Available from every row, so managing a folder never means navigating into it first. */}
        <span className={styles.treeActions}>
          <Tooltip title="Rename folder" arrow>
            <button
              type="button"
              className={styles.treeIconButton}
              onClick={() => handlers.onStartRename(folderId)}
              aria-label={`Rename folder ${folder.name}`}
            >
              <EditOutlinedIcon fontSize="small" />
            </button>
          </Tooltip>
          {/* Without an id there's no parent to nest under, and the create would
              silently make a top-level folder instead. */}
          {folderId && depth === 0 && (
            <Tooltip title="Add a subfolder" arrow>
              <button
                type="button"
                className={styles.treeIconButton}
                onClick={() => handlers.onAddSubfolder(folderId)}
                aria-label={`Add a subfolder to ${folder.name}`}
              >
                <AddIcon fontSize="small" />
              </button>
            </Tooltip>
          )}
          <Tooltip title="Delete folder" arrow>
            <button
              type="button"
              className={`${styles.treeIconButton} ${styles.treeIconButtonDanger}`}
              onClick={() => handlers.onDelete(folder)}
              aria-label={`Delete folder ${folder.name}`}
            >
              <DeleteOutlineIcon fontSize="small" />
            </button>
          </Tooltip>
        </span>
      </div>

      {children.length > 0 && expanded && (
        // Each sibling group is its own sortable list, so a drag reorders within one
        // level instead of trying to reparent across the tree.
        <SortableContext items={children.map((child) => String(child.id || ''))} strategy={verticalListSortingStrategy}>
          <div className={styles.treeChildren}>
            {children.map((child) => (
              <FolderTreeItem key={child.id || child.name} folder={child} depth={depth + 1} handlers={handlers} />
            ))}
          </div>
        </SortableContext>
      )}
    </div>
  );
}
