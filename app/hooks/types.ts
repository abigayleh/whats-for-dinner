import type { RefObject } from 'react';
import type { FilterProps } from '../../components/types';
import type { Recipe } from '../types';

export interface UseBrowseRecipesResult {
  recipeList: Recipe[];
  filterModalOpen: boolean;
  loading: boolean;
  isFetchingMore: boolean;
  searchInput: string;
  loadMoreRef: RefObject<HTMLDivElement | null>;
  setFilterModalOpen: (open: boolean) => void;
  setSearchInput: (value: string) => void;
  handleApplySearch: () => void;
  handleRefreshRecipes: () => void;
  filterProps: FilterProps;
}