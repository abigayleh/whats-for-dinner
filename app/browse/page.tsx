"use client"

import React from 'react';
import BrowseRecipesToolbar from '../../components/BrowseRecipesToolbar';
import BrowseRecipesFilterModal from '../../components/BrowseRecipesFilterModal';
import BrowseRecipesContent from '../../components/BrowseRecipesContent';
import { useBrowseRecipes } from '../hooks/useBrowseRecipes';
import styles from '../styles.module.scss';

export default function BrowseRecipesPage() {
  const browseRecipes = useBrowseRecipes();

  return (
    <div className={styles.pageWrap}>
      <div className="text-primary flex flex-col justify-center">
        <BrowseRecipesToolbar
          searchInput={browseRecipes.searchInput}
          onSearchInputChange={browseRecipes.setSearchInput}
          onApplySearch={browseRecipes.handleApplySearch}
          onOpenFilter={() => browseRecipes.setFilterModalOpen(true)}
          onRefreshRecipes={browseRecipes.handleRefreshRecipes}
        />

        <BrowseRecipesFilterModal
          open={browseRecipes.filterModalOpen}
          onClose={() => browseRecipes.setFilterModalOpen(false)}
          filterProps={browseRecipes.filterProps}
        />

        <BrowseRecipesContent
          loading={browseRecipes.loading}
          isFetchingMore={browseRecipes.isFetchingMore}
          recipeList={browseRecipes.recipeList}
          loadMoreRef={browseRecipes.loadMoreRef}
        />
      </div>
    </div>
  );
}
