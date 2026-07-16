"use client";

import RecipeBrowserHeader from '../../components/recipeBrowser/RecipeBrowserHeader';
import type { SavedRecipesHeaderProps } from './types';

// Saved Recipes is the full browser: page title, folder CRUD, nested subfolders, drag-reorder.
export default function SavedRecipesHeader({ viewModel }: SavedRecipesHeaderProps) {
  return (
    <RecipeBrowserHeader viewModel={viewModel} showPageHeader showFolderCrud showSubfolders enableReorder />
  );
}
