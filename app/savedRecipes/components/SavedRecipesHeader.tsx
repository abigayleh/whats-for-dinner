"use client";

import Link from 'next/link';
import { Tooltip } from '@mui/material';
import CreateNewFolderOutlinedIcon from '@mui/icons-material/CreateNewFolderOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { SavedRecipesHeaderProps } from './types';
import type { FolderWithResolvedRecipes } from '../types';
import FolderSearchControls from '../../components/recipeFolders/FolderSearchControls';
import FolderTabsRow, { FOLDER_ROW_LABEL } from '../../components/recipeFolders/FolderTabsRow';
import styles from '../styles.module.scss';
import appStyles from '../../styles.module.scss';

const folderKey = (folder: FolderWithResolvedRecipes) => `folder:${folder.id || folder.name}`;

export default function SavedRecipesHeader({ viewModel }: SavedRecipesHeaderProps) {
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
          onClick={() => viewModel.openFolderEditModal(folder)}
          aria-label="Edit folder name"
        >
          <EditOutlinedIcon fontSize="small" />
        </button>
      </Tooltip>
      <Tooltip title="Delete folder" arrow>
        <button
          type="button"
          className={`${styles.folderTabIconButton} ${styles.folderTabIconButtonDanger}`}
          onClick={() => viewModel.openFolderDeleteModal(folder)}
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

  return (
    <>
      <header className={appStyles.pageHeader}>
        <p className={appStyles.pageEyebrow}>Your recipe space, simplified</p>
        <h1 className={appStyles.pageTitle}>Saved Recipes</h1>
      </header>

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
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('myRecipes') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('myRecipes')}
        >
          <MenuBookOutlinedIcon className={styles.tabIcon} fontSize="small" />
          My Recipes
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('favorites') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('favorites')}
        >
          <StarOutlineIcon className={styles.tabIcon} fontSize="small" />
          Favorites
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${selectedFilterKeys.has('wantToTry') ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.toggleFilterKey('wantToTry')}
        >
          <AccessTimeIcon className={styles.tabIcon} fontSize="small" />
          Want to Try
        </button>

        <div className={styles.tabRowActions}>
          <Link href={addRecipeHref} className={`${styles.sectionSwitchButton} ${styles.addRecipeButton}`}>
            Add Recipe
          </Link>
          <button
            type="button"
            className={`${styles.sectionSwitchButton} ${styles.createFolderTopButton}`}
            onClick={() => viewModel.openCreateFolderModal()}
            aria-label="Create folder"
          >
            <CreateNewFolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
            <span className={styles.createFolderText}>Create Folder</span>
          </button>
        </div>

        <FolderTabsRow
          items={visibleFolders.map((folder) => ({ key: folderKey(folder), name: folder.name }))}
          isActive={(key) => selectedFilterKeys.has(key)}
          onSelect={(key) => viewModel.toggleFilterKey(key)}
          reorderEnabled={folderSort === 'custom' && !folderSearch.trim()}
          onReorder={handleReorder}
          expandedKey={isSubfolderActive ? null : activeFolderKey}
          renderActions={actionsForGroup(visibleFolders)}
        />

        {activeTopFolder && (
          <FolderTabsRow
            label={null}
            items={activeSubfolders.map((folder) => ({ key: folderKey(folder), name: folder.name }))}
            isActive={(key) => selectedFilterKeys.has(key)}
            onSelect={(key) => viewModel.toggleFilterKey(key)}
            reorderEnabled={folderSort === 'custom'}
            onReorder={handleReorder}
            expandedKey={isSubfolderActive ? activeFolderKey : null}
            renderActions={actionsForGroup(activeSubfolders)}
            leading={
              <>
                <span className={`${styles.folderTabsLabel} ${styles.folderTabsLabelSpacer}`} aria-hidden="true">
                  {FOLDER_ROW_LABEL}
                </span>
                {/* Without an id there's no parent to nest under, and the create would
                    silently make a top-level folder instead. */}
                {activeTopFolder.id ? (
                  <Tooltip title={`Add a subfolder to ${activeTopFolder.name}`} arrow>
                    <button
                      type="button"
                      className={styles.addSubfolderButton}
                      onClick={() => viewModel.openCreateFolderModal(activeTopFolder.id)}
                      aria-label={`Add a subfolder to ${activeTopFolder.name}`}
                    >
                      <AddIcon fontSize="small" />
                    </button>
                  </Tooltip>
                ) : null}
              </>
            }
          />
        )}
      </nav>
    </>
  );
}
