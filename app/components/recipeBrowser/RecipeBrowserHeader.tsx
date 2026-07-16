"use client";

import Link from 'next/link';
import { Tooltip } from '@mui/material';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { RecipeBrowserHeaderProps } from './types';
import type { FolderWithResolvedRecipes } from '../../savedRecipes/types';
import FolderSearchControls from '../recipeFolders/FolderSearchControls';
import FolderTabsRow from '../recipeFolders/FolderTabsRow';
import styles from '../../savedRecipes/styles.module.scss';
import appStyles from '../../styles.module.scss';

const folderKey = (folder: FolderWithResolvedRecipes) => `folder:${folder.id || folder.name}`;

export default function RecipeBrowserHeader({
  viewModel,
  showPageHeader = false,
  showFolderCrud = false,
  showSubfolders = false,
  enableReorder = false,
}: RecipeBrowserHeaderProps) {
  const {
    folderSearch,
    folderSort,
    recipeSearch,
    visibleFolders,
    selectedFilterKeys,
    activeFolder,
    activeTopFolder,
    activeSubfolders,
    folders,
  } = viewModel;

  // Reordering a row only moves that row's siblings; everything else keeps its relative order.
  const handleReorder = (orderedKeys: string[]) => {
    if (!viewModel.reorderFolders) return;
    const folderByKey = new Map(folders.map((folder) => [folderKey(folder), folder]));
    const reordered = orderedKeys
      .map((key) => folderByKey.get(key))
      .filter((folder): folder is FolderWithResolvedRecipes => Boolean(folder));
    const reorderedKeySet = new Set(orderedKeys);
    const untouched = folders.filter((folder) => !reorderedKeySet.has(folderKey(folder)));
    viewModel.reorderFolders([...reordered, ...untouched]);
  };

  const renderFolderActions = (folder: FolderWithResolvedRecipes) => (
    <>
      <Tooltip title="Edit folder name" arrow>
        <button
          type="button"
          className={styles.folderTabIconButton}
          onClick={() => viewModel.openFolderEditModal?.(folder)}
          aria-label="Edit folder name"
        >
          <EditOutlinedIcon fontSize="small" />
        </button>
      </Tooltip>
      <Tooltip title="Delete folder" arrow>
        <button
          type="button"
          className={`${styles.folderTabIconButton} ${styles.folderTabIconButtonDanger}`}
          onClick={() => viewModel.openFolderDeleteModal?.(folder)}
          aria-label="Delete folder"
        >
          <DeleteOutlineIcon fontSize="small" />
        </button>
      </Tooltip>
    </>
  );

  const actionsForGroup = (group: FolderWithResolvedRecipes[]) => (item: { key: string }) => {
    const folder = group.find((candidate) => folderKey(candidate) === item.key);
    return folder ? renderFolderActions(folder) : null;
  };

  // Icons hang off whichever chip is actually selected, matching the highlight.
  const activeFolderKey = activeFolder ? folderKey(activeFolder) : null;
  const isSubfolderActive = Boolean(activeFolder?.parentId);
  const addRecipeHref = activeFolder?.id
    ? `/addRecipe?folderId=${encodeURIComponent(activeFolder.id)}`
    : '/addRecipe';
  const folderReorderEnabled = enableReorder && Boolean(viewModel.reorderFolders);

  return (
    <>
      {showPageHeader && (
        <header className={appStyles.pageHeader}>
          <p className={appStyles.pageEyebrow}>Your recipe space, simplified</p>
          <h1 className={appStyles.pageTitle}>Saved Recipes</h1>
        </header>
      )}

      <FolderSearchControls
        folderSearch={folderSearch}
        recipeSearch={recipeSearch}
        folderSort={folderSort}
        onFolderSearchChange={viewModel.setFolderSearch}
        onRecipeSearchChange={viewModel.setRecipeSearch}
        onFolderSortChange={viewModel.setFolderSort}
        showFolderControls={false}
      />

      <nav className={styles.sectionSwitchRow} aria-label="Recipe sections">
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('all') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('all')}
        >
          <GridViewOutlinedIcon className={styles.tabIcon} fontSize="small" />
          <span className={styles.tabLabel}>All Recipes</span>
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('myRecipes') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('myRecipes')}
        >
          <MenuBookOutlinedIcon className={styles.tabIcon} fontSize="small" />
          <span className={styles.tabLabel}>My Recipes</span>
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('favorites') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('favorites')}
        >
          <StarOutlineIcon className={styles.tabIcon} fontSize="small" />
          <span className={styles.tabLabel}>Favorites</span>
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('wantToTry') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('wantToTry')}
        >
          <AccessTimeIcon className={styles.tabIcon} fontSize="small" />
          <span className={styles.tabLabel}>Want to Try</span>
        </button>

        {showFolderCrud && (
          <div className={styles.tabRowActions}>
            <Link href={addRecipeHref} className={`${styles.sectionSwitchButton} ${styles.addRecipeButton}`}>
              <AddIcon className={styles.tabIcon} fontSize="small" />
              <span className={styles.tabLabel}>Add Recipe</span>
            </Link>
          </div>
        )}

        <FolderTabsRow
          label={null}
          items={visibleFolders.map((folder) => ({ key: folderKey(folder), name: folder.name }))}
          isActive={(key) => selectedFilterKeys.has(key)}
          onSelect={(key) => viewModel.toggleFilterKey(key)}
          reorderEnabled={folderReorderEnabled && folderSort === 'custom' && !folderSearch.trim()}
          onReorder={folderReorderEnabled ? handleReorder : undefined}
          expandedKey={isSubfolderActive ? null : activeFolderKey}
          renderActions={showFolderCrud ? actionsForGroup(visibleFolders) : undefined}
          leading={
            showFolderCrud ? (
              <Tooltip title="Create folder" arrow>
                <button
                  type="button"
                  className={styles.addFolderButton}
                  onClick={() => viewModel.openCreateFolderModal?.()}
                  aria-label="Create folder"
                >
                  <AddIcon fontSize="small" />
                </button>
              </Tooltip>
            ) : undefined
          }
        />

        {showSubfolders && activeTopFolder && (
          <FolderTabsRow
            label={null}
            items={activeSubfolders.map((folder) => ({ key: folderKey(folder), name: folder.name }))}
            isActive={(key) => selectedFilterKeys.has(key)}
            onSelect={(key) => viewModel.toggleFilterKey(key)}
            reorderEnabled={folderReorderEnabled && folderSort === 'custom'}
            onReorder={folderReorderEnabled ? handleReorder : undefined}
            expandedKey={isSubfolderActive ? activeFolderKey : null}
            renderActions={showFolderCrud ? actionsForGroup(activeSubfolders) : undefined}
            leading={
              // Only when folder CRUD is on: the spacer reserves the width of the main row's
              // create-folder button so subfolder chips line up under the parent's chips. With
              // CRUD off (picker), the main row has no such button, so no spacer is needed.
              showFolderCrud ? (
                <>
                  <span className={`${styles.addFolderButton} ${styles.addFolderSpacer}`} aria-hidden="true" />
                  {/* Without an id there's no parent to nest under, and the create would
                      silently make a top-level folder instead. */}
                  {activeTopFolder.id ? (
                    <Tooltip title={`Add a subfolder to ${activeTopFolder.name}`} arrow>
                      <button
                        type="button"
                        className={styles.addFolderButton}
                        onClick={() => viewModel.openCreateFolderModal?.(activeTopFolder.id)}
                        aria-label={`Add a subfolder to ${activeTopFolder.name}`}
                      >
                        <AddIcon fontSize="small" />
                      </button>
                    </Tooltip>
                  ) : null}
                </>
              ) : undefined
            }
          />
        )}
      </nav>
    </>
  );
}
