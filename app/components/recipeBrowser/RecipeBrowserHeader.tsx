"use client";

import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import type { RecipeBrowserHeaderProps } from './types';
import type { FolderWithResolvedRecipes } from '../../savedRecipes/types';
import FolderSearchControls from '../recipeFolders/FolderSearchControls';
import FolderTabsRow from '../recipeFolders/FolderTabsRow';
import styles from '../../savedRecipes/styles.module.scss';

const folderKey = (folder: FolderWithResolvedRecipes) => `folder:${folder.id || folder.name}`;

const CORE_TABS = [
  { key: 'all', label: 'All Recipes', Icon: GridViewOutlinedIcon },
  { key: 'myRecipes', label: 'My Recipes', Icon: MenuBookOutlinedIcon },
  { key: 'favorites', label: 'Favorites', Icon: StarOutlineIcon },
  { key: 'wantToTry', label: 'Want to Try', Icon: AccessTimeIcon },
];

/**
 * The chip header for the Meal Planner recipe picker. Saved Recipes has its own rail
 * (RecipeLibraryRail) — this stayed behind for the picker, which browses but never
 * edits folders, so it carries no folder CRUD, page title or reordering.
 */
export default function RecipeBrowserHeader({ viewModel, showSubfolders = false }: RecipeBrowserHeaderProps) {
  const { recipeSearch, folderSearch, folderSort, visibleFolders, selectedFilterKeys, activeTopFolder, activeSubfolders } =
    viewModel;

  const activeFolderKey = viewModel.activeFolder ? folderKey(viewModel.activeFolder) : null;
  const isSubfolderActive = Boolean(viewModel.activeFolder?.parentId);

  return (
    <>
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
        {CORE_TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            className={`${styles.sectionSwitchButton} ${styles.coreSectionButton} ${
              selectedFilterKeys.has(key) ? styles.sectionSwitchButtonActive : ''
            }`}
            onClick={() => viewModel.toggleFilterKey(key)}
          >
            <Icon className={styles.tabIcon} fontSize="small" />
            <span className={styles.tabLabel}>{label}</span>
          </button>
        ))}

        <FolderTabsRow
          label={null}
          items={visibleFolders.map((folder) => ({ key: folderKey(folder), name: folder.name }))}
          isActive={(key) => selectedFilterKeys.has(key)}
          onSelect={(key) => viewModel.toggleFilterKey(key)}
          expandedKey={isSubfolderActive ? null : activeFolderKey}
        />

        {showSubfolders && activeTopFolder && (
          <FolderTabsRow
            label={null}
            items={activeSubfolders.map((folder) => ({ key: folderKey(folder), name: folder.name }))}
            isActive={(key) => selectedFilterKeys.has(key)}
            onSelect={(key) => viewModel.toggleFilterKey(key)}
            expandedKey={isSubfolderActive ? activeFolderKey : null}
          />
        )}
      </nav>
    </>
  );
}
