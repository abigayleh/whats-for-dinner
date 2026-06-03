"use client";

import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import CreateNewFolderOutlinedIcon from '@mui/icons-material/CreateNewFolderOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import type { SavedRecipesHeaderProps } from './types';
import styles from '../styles.module.scss';
import appStyles from '../../styles.module.scss';

export default function SavedRecipesHeader({ viewModel }: SavedRecipesHeaderProps) {
  const { folderSearch, folderSort, recipeSearch, visibleFolders, activeSection } = viewModel;

  return (
    <>
      <header className={appStyles.pageHeader}>
        <h1 className={appStyles.pageTitle}>Saved Recipes</h1>
        <p className={appStyles.pageSubtitle}>Your recipe space, simplified.</p>
      </header>

      <div className={styles.folderControlsRow}>
        <input
          type="text"
          value={folderSearch}
          onChange={(event) => viewModel.setFolderSearch(event.target.value)}
          className={styles.folderSearchInput}
          placeholder="Search folders"
        />
        <input
          type="text"
          value={recipeSearch}
          onChange={(event) => viewModel.setRecipeSearch(event.target.value)}
          className={styles.folderSearchInput}
          placeholder="Search recipes"
        />
        <select
          value={folderSort}
          onChange={(event) => viewModel.setFolderSort(event.target.value as SavedRecipesHeaderProps['viewModel']['folderSort'])}
          className={styles.folderSortSelect}
        >
          <option value="newest">Sort: Newest</option>
          <option value="a-z">Sort: A-Z</option>
          <option value="mostRecipes">Sort: Most Recipes</option>
        </select>
      </div>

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

        <div className={styles.folderTabsGroup}>
          <div className={styles.folderTabsItems}>
            {visibleFolders.length > 0 && <span className={styles.folderTabsLabel}>My Folders</span>}

            {visibleFolders.map((folder) => {
              const folderPanelKey = `folder:${folder.id || folder.name}`;
              return (
                <button
                  key={folderPanelKey}
                  type="button"
                  className={`${styles.sectionSwitchButton} ${styles.userFolderButton} ${activeSection === folderPanelKey ? styles.sectionSwitchButtonActive : ''}`}
                  onClick={() => viewModel.setExpandedPanelWithCache(folderPanelKey)}
                >
                  <FolderOutlinedIcon className={styles.tabIcon} fontSize="small" />
                  {folder.name}
                </button>
              );
            })}
          </div>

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
      </nav>
    </>
  );
}