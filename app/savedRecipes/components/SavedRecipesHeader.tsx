"use client";

import Link from 'next/link';
import { Tooltip } from '@mui/material';
import CreateNewFolderOutlinedIcon from '@mui/icons-material/CreateNewFolderOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { SavedRecipesHeaderProps } from './types';
import type { FolderWithResolvedRecipes } from '../types';
import FolderSearchControls from '../../components/recipeFolders/FolderSearchControls';
import FolderTabsRow from '../../components/recipeFolders/FolderTabsRow';
import styles from '../styles.module.scss';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesHeader({ viewModel }: SavedRecipesHeaderProps) {
  const { folderSearch, folderSort, recipeSearch, visibleFolders, selectedFilterKeys, singleSelectionKey, activeFolder, folders } = viewModel;

  const handleReorder = (orderedKeys: string[]) => {
    const folderByKey = new Map(visibleFolders.map((folder) => [`folder:${folder.id || folder.name}`, folder]));
    const reorderedVisible = orderedKeys
      .map((key) => folderByKey.get(key))
      .filter((folder): folder is FolderWithResolvedRecipes => Boolean(folder));
    const reorderedKeySet = new Set(orderedKeys);
    const untouched = folders.filter((folder) => !reorderedKeySet.has(`folder:${folder.id || folder.name}`));
    viewModel.reorderFolders([...reorderedVisible, ...untouched]);
  };

  return (
    <>
      <header className={appStyles.pageHeader}>
        <h1 className={appStyles.pageTitle}>Saved Recipes</h1>
        <p className={appStyles.pageSubtitle}>Your recipe space, simplified.</p>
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
          {singleSelectionKey === 'myRecipes' && (
            <Link href="/addRecipe" className={`${styles.sectionSwitchButton} ${styles.addRecipeButton}`}>
              Add Recipe
            </Link>
          )}
          <button
            type="button"
            className={`${styles.sectionSwitchButton} ${styles.createFolderTopButton}`}
            onClick={() => viewModel.setIsCreateFolderOpen(true)}
            aria-label="Create folder"
          >
            <CreateNewFolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
            <span className={styles.createFolderText}>Create Folder</span>
          </button>
        </div>

        <FolderTabsRow
          items={visibleFolders.map((folder) => ({ key: `folder:${folder.id || folder.name}`, name: folder.name }))}
          isActive={(key) => selectedFilterKeys.has(key)}
          onSelect={(key) => viewModel.toggleFilterKey(key)}
          reorderEnabled={folderSort === 'custom' && !folderSearch.trim()}
          onReorder={handleReorder}
          expandedKey={activeFolder ? `folder:${activeFolder.id || activeFolder.name}` : null}
          renderActions={() =>
            activeFolder && (
              <>
                <Tooltip title="Add recipe" arrow>
                  <Link
                    href={activeFolder.id ? `/addRecipe?folderId=${encodeURIComponent(activeFolder.id)}` : '/addRecipe'}
                    className={styles.folderTabIconButton}
                    aria-label="Add recipe"
                  >
                    <AddCircleOutlineIcon fontSize="small" />
                  </Link>
                </Tooltip>
                <Tooltip title="Edit folder name" arrow>
                  <button
                    type="button"
                    className={styles.folderTabIconButton}
                    onClick={() => viewModel.openFolderEditModal(activeFolder)}
                    aria-label="Edit folder name"
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </button>
                </Tooltip>
                <Tooltip title="Delete folder" arrow>
                  <button
                    type="button"
                    className={`${styles.folderTabIconButton} ${styles.folderTabIconButtonDanger}`}
                    onClick={() => viewModel.openFolderDeleteModal(activeFolder)}
                    aria-label="Delete folder"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </button>
                </Tooltip>
              </>
            )
          }
        />
      </nav>
    </>
  );
}