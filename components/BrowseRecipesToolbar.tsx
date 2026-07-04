"use client";

import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import type { BrowseRecipesToolbarProps } from '../app/components/types';
import styles from '../app/styles.module.scss';

export default function BrowseRecipesToolbar({
  searchInput,
  onSearchInputChange,
  onApplySearch,
  onOpenFilter,
  onRefreshRecipes,
}: BrowseRecipesToolbarProps) {
  return (
    <div className={styles.filterContainer}>
      <span className={styles.title}>Recipes</span>
      <div className={styles.filterActions}>
        <div className={styles.searchBar}>
          <input
            type="text"
            value={searchInput}
            onChange={(event) => onSearchInputChange(event.target.value)}
            onBlur={onApplySearch}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                onApplySearch();
              }
            }}
            placeholder="Search by recipe or ingredient..."
            className={styles.searchInput}
            aria-label="Search recipes"
          />
        </div>
        <div className={styles.toolbarButtons}>
          <button type="button" onClick={onOpenFilter} aria-label="Open filters">
            <FilterListRoundedIcon fontSize="small" />
            <span className={styles.toolbarActionLabel}>Filter</span>
          </button>
          <button type="button" onClick={onRefreshRecipes} aria-label="Refresh recipes">
            <RefreshRoundedIcon fontSize="small" />
            <span className={styles.toolbarActionLabel}>Refresh Recipes</span>
          </button>
        </div>
      </div>
    </div>
  );
}