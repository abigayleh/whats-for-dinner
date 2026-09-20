"use client";

import { useEffect, useState } from 'react';
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Tooltip } from '@mui/material';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CreateNewFolderOutlinedIcon from '@mui/icons-material/CreateNewFolderOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { ALL_KEY } from '../../components/recipeBrowser/useRecipeBrowser';
import type { FolderWithResolvedRecipes } from '../types';
import type { SavedRecipesHookResult } from '../hooks/types';
import FolderTreeItem, { type FolderTreeHandlers } from './FolderTreeItem';
import styles from '../styles.module.scss';

const folderKey = (folder: FolderWithResolvedRecipes) => `folder:${folder.id || folder.name}`;

interface RecipeLibraryRailProps {
  viewModel: SavedRecipesHookResult;
  isOpen: boolean;
  onClose: () => void;
}

export default function RecipeLibraryRail({ viewModel, isOpen, onClose }: RecipeLibraryRailProps) {
  const {
    folders,
    visibleFolders,
    myRecipes,
    savedRecipes,
    wantToTry,
    allSavedResults,
    selectedFilterKeys,
    activeFolder,
    recipeSearch,
    folderSort,
  } = viewModel;

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [renamingId, setRenamingId] = useState<string | null>(null);

  // A subfolder can be selected from a persisted filter, so open its ancestors rather
  // than leaving the active folder hidden inside a collapsed parent.
  useEffect(() => {
    if (!activeFolder?.parentId) return;
    setExpanded((prev) => (prev.has(activeFolder.parentId as string) ? prev : new Set(prev).add(activeFolder.parentId as string)));
  }, [activeFolder]);

  const childrenOf = (folderId: string) =>
    folders
      .filter((folder) => folder.parentId === folderId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const descendantCount = (folderId: string): number =>
    childrenOf(folderId).reduce(
      (total, child) => total + child.resolvedRecipes.length + descendantCount(String(child.id || '')),
      0
    );

  const collections = [
    { key: ALL_KEY, label: 'All Recipes', icon: <GridViewOutlinedIcon fontSize="small" />, count: allSavedResults.length },
    { key: 'myRecipes', label: 'My Recipes', icon: <MenuBookOutlinedIcon fontSize="small" />, count: myRecipes.length },
    { key: 'favorites', label: 'Favorites', icon: <StarOutlineIcon fontSize="small" />, count: savedRecipes.length },
    { key: 'wantToTry', label: 'Want to Try', icon: <AccessTimeIcon fontSize="small" />, count: wantToTry.length },
  ];

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // Hold-to-drag on touch so swiping the rail scrolls instead of grabbing a row.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  );

  // Custom order is the only order that's yours to rearrange; A-Z and Most Recipes are views of it.
  const reorderEnabled = Boolean(viewModel.reorderFolders) && folderSort === 'custom';

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !viewModel.reorderFolders) return;

    const dragged = folders.find((folder) => String(folder.id || '') === String(active.id));
    const target = folders.find((folder) => String(folder.id || '') === String(over.id));
    // Only siblings reorder — dropping onto another level would mean reparenting.
    if (!dragged || !target || (dragged.parentId ?? null) !== (target.parentId ?? null)) return;

    const siblings = dragged.parentId ? childrenOf(dragged.parentId) : visibleFolders;
    const oldIndex = siblings.findIndex((folder) => folder.id === dragged.id);
    const newIndex = siblings.findIndex((folder) => folder.id === target.id);
    if (oldIndex === -1 || newIndex === -1) return;

    // Reordering one group only moves that group; everything else keeps its relative order.
    const reordered = arrayMove(siblings, oldIndex, newIndex);
    const movedIds = new Set(reordered.map((folder) => folder.id));
    const untouched = folders.filter((folder) => !movedIds.has(folder.id));
    viewModel.reorderFolders([...reordered, ...untouched]);
  };

  const handlers: FolderTreeHandlers = {
    isActive: (folder) => selectedFilterKeys.has(folderKey(folder)),
    isExpanded: (folderId) => expanded.has(folderId),
    onToggleExpand: (folderId) =>
      setExpanded((prev) => {
        const next = new Set(prev);
        if (next.has(folderId)) next.delete(folderId);
        else next.add(folderId);
        return next;
      }),
    onSelect: (folder) => {
      const folderId = String(folder.id || '');
      const firstChild = childrenOf(folderId)[0];
      if (firstChild) {
        setExpanded((prev) => new Set(prev).add(folderId));
        // A parent with nothing of its own would show an empty grid, so land on its first subfolder.
        if (folder.resolvedRecipes.length === 0 && !selectedFilterKeys.has(folderKey(firstChild))) {
          viewModel.toggleFilterKey(folderKey(firstChild));
          onClose();
          return;
        }
      }
      viewModel.toggleFilterKey(folderKey(folder));
      onClose();
    },
    childrenOf,
    descendantCount,
    renamingId,
    onStartRename: setRenamingId,
    onCommitRename: (folder, name) => {
      setRenamingId(null);
      const next = name.trim();
      if (!next || next === folder.name || !folder.id) return;
      void viewModel.renameFolder(folder.id, next);
    },
    onCancelRename: () => setRenamingId(null),
    onAddSubfolder: (parentId) => viewModel.openCreateFolderModal(parentId),
    onDelete: (folder) => viewModel.openFolderDeleteModal(folder),
    reorderEnabled,
  };

  return (
    <nav className={`${styles.rail} ${isOpen ? styles.railOpen : ''}`} aria-label="Recipe library">
      <div className={styles.railSearch}>
        <SearchIcon className={styles.railSearchIcon} fontSize="small" />
        <input
          type="text"
          value={recipeSearch}
          onChange={(event) => viewModel.setRecipeSearch(event.target.value)}
          className={styles.railSearchInput}
          placeholder="Search by recipe or ingredient..."
          aria-label="Search by recipe or ingredient"
        />
      </div>

      <div className={styles.railGroup}>
        <h2 className={styles.railGroupTitle}>Collections</h2>
        <div className={styles.railList}>
          {collections.map((collection) => {
            const active = selectedFilterKeys.has(collection.key);
            return (
              <button
                key={collection.key}
                type="button"
                className={`${styles.treeRow} ${styles.railCollection} ${active ? styles.treeRowActive : ''}`}
                onClick={() => {
                  viewModel.toggleFilterKey(collection.key);
                  onClose();
                }}
                aria-current={active ? 'true' : undefined}
                aria-label={collection.label}
              >
                <span className={styles.treeTwistySpacer} aria-hidden="true" />
                <span className={styles.treeIcon}>{collection.icon}</span>
                <span className={styles.treeLabel}>{collection.label}</span>
                <span className={styles.treeCount}>{collection.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.railGroup}>
        <h2 className={styles.railGroupTitle}>
          Folders
          {reorderEnabled && visibleFolders.length > 1 && (
            <span className={styles.railGroupHint}>drag to reorder</span>
          )}
        </h2>

        <div className={styles.railList}>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={visibleFolders.map((folder) => String(folder.id || ''))}
              strategy={verticalListSortingStrategy}
            >
              {visibleFolders.map((folder) => (
                <FolderTreeItem key={folder.id || folder.name} folder={folder} depth={0} handlers={handlers} />
              ))}
            </SortableContext>
          </DndContext>

          {visibleFolders.length === 0 && (
            <p className={styles.railEmpty}>No folders yet. Create one to group recipes.</p>
          )}
        </div>

        <Tooltip title="Create folder" arrow>
          <button
            type="button"
            className={styles.railNewFolder}
            onClick={() => viewModel.openCreateFolderModal()}
            aria-label="Create folder"
          >
            <CreateNewFolderOutlinedIcon fontSize="small" />
            New folder
          </button>
        </Tooltip>
      </div>
    </nav>
  );
}
