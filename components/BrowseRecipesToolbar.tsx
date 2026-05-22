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
            placeholder="Search recipes"
            className={styles.searchInput}
            aria-label="Search recipes"
          />
        </div>
        <button type="button" onClick={onOpenFilter}>
          <FilterListRoundedIcon fontSize="small" />
          <span>Filter</span>
        </button>
        <button type="button" onClick={onRefreshRecipes}>
          <RefreshRoundedIcon fontSize="small" />
          <span>Refresh Recipes</span>
        </button>
      </div>
    </div>
  );
}