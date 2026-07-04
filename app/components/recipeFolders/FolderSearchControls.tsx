"use client";

import type { FolderSortOption } from './types';
import styles from '../../savedRecipes/styles.module.scss';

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
        <select
          value={folderSort}
          onChange={(event) => onFolderSortChange(event.target.value as FolderSortOption)}
          className={styles.folderSortSelect}
        >
          <option value="custom">Sort: My Order</option>
          <option value="a-z">Sort: A-Z</option>
          <option value="mostRecipes">Sort: Most Recipes</option>
        </select>
      )}
    </div>
  );
}
