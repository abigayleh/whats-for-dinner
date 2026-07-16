"use client";

import Dropdown from '../../../components/Dropdown/Dropdown';
import type { FolderSortOption } from './types';
import styles from '../../savedRecipes/styles.module.scss';

const FOLDER_SORT_OPTIONS = [
  { value: 'custom', label: 'Sort: My Order' },
  { value: 'a-z', label: 'Sort: A-Z' },
  { value: 'mostRecipes', label: 'Sort: Most Recipes' },
];

interface FolderSearchControlsProps {
  folderSearch: string;
  recipeSearch: string;
  folderSort: FolderSortOption;
  onFolderSearchChange: (value: string) => void;
  onRecipeSearchChange: (value: string) => void;
  onFolderSortChange: (value: FolderSortOption) => void;
  showFolderControls?: boolean;
  style?: React.CSSProperties;
}

export default function FolderSearchControls({
  folderSearch,
  recipeSearch,
  folderSort,
  onFolderSearchChange,
  onRecipeSearchChange,
  onFolderSortChange,
  showFolderControls = true,
  style,
}: FolderSearchControlsProps) {
  return (
    <div className={styles.folderControlsRow} style={style}>
      {showFolderControls && (
        <input
          type="text"
          value={folderSearch}
          onChange={(event) => onFolderSearchChange(event.target.value)}
          className={styles.folderSearchInput}
          placeholder="Search folders"
        />
      )}
      <input
        type="text"
        value={recipeSearch}
        onChange={(event) => onRecipeSearchChange(event.target.value)}
        className={styles.folderSearchInput}
        placeholder="Search by recipe or ingredient..."
      />
      {showFolderControls && (
        <Dropdown
          value={folderSort}
          onChange={(value) => onFolderSortChange(value as FolderSortOption)}
          options={FOLDER_SORT_OPTIONS}
          ariaLabel="Sort folders"
          className={styles.folderSortDropdown}
        />
      )}
    </div>
  );
}
