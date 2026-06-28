"use client";

import CreateNewFolderOutlinedIcon from '@mui/icons-material/CreateNewFolderOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import type { SavedRecipesHeaderProps } from './types';
import type { FolderWithResolvedRecipes } from '../types';
import FolderSearchControls from '../../components/recipeFolders/FolderSearchControls';
import FolderTabsRow from '../../components/recipeFolders/FolderTabsRow';
import styles from '../styles.module.scss';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesHeader({ viewModel }: SavedRecipesHeaderProps) {
  const { folderSearch, folderSort, recipeSearch, visibleFolders, activeSection, folders } = viewModel;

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
      />

      <nav className={styles.sectionSwitchRow} aria-label="Recipe sections">
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${activeSection === 'myRecipes' ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.setExpandedPanelWithCache('myRecipes')}
        >
          <MenuBookOutlinedIcon className={styles.tabIcon} fontSize="small" />
          My Recipes
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${activeSection === 'favorites' ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.setExpandedPanelWithCache('favorites')}
        >
          <StarOutlineIcon className={styles.tabIcon} fontSize="small" />
          Favorites
        </button>
        <button
          type="button"
          className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${activeSection === 'wantToTry' ? styles.sectionSwitchButtonActive : ''}`}
          onClick={() => viewModel.setExpandedPanelWithCache('wantToTry')}
        >
          <AccessTimeIcon className={styles.tabIcon} fontSize="small" />
          Want to Try
        </button>

        <FolderTabsRow
          items={visibleFolders.map((folder) => ({ key: `folder:${folder.id || folder.name}`, name: folder.name }))}
          activeKey={typeof activeSection === 'string' ? activeSection : ''}
          onSelect={(key) => viewModel.setExpandedPanelWithCache(key)}
          reorderEnabled={folderSort === 'custom' && !folderSearch.trim()}
          onReorder={handleReorder}
          trailing={
            <button
              type="button"
              className={`${styles.sectionSwitchButton} ${styles.createFolderTopButton}`}
              onClick={() => viewModel.setIsCreateFolderOpen(true)}
              aria-label="Create folder"
            >
              <CreateNewFolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
              <span className={styles.createFolderText}>Create Folder</span>
            </button>
          }
        />
      </nav>
    </>
  );
}