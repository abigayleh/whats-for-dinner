import type { RefObject } from 'react';
import type { FilterProps } from '../../components/types';
import type { Recipe } from '../types';

export interface BrowseRecipesToolbarProps {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onApplySearch: () => void;
  onOpenFilter: () => void;
  onRefreshRecipes: () => void;
}

export interface BrowseRecipesFilterModalProps {
  open: boolean;
  onClose: () => void;
  filterProps: FilterProps;
}

export interface BrowseRecipesContentProps {
  loading: boolean;
  isFetchingMore: boolean;
  recipeList: Recipe[];
  loadMoreRef: RefObject<HTMLDivElement | null>;
}