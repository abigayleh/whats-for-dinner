"use client";

import RecipeBrowserSection from '../../components/recipeBrowser/RecipeBrowserSection';
import type { SavedRecipesSectionProps } from './types';

// Saved Recipes cards navigate, reorder, and can be removed from a folder. Save actions
// (favorite/want-to-try/folder) are always on — RecipeSaveActions reads/writes the shared
// cache directly, so the section doesn't need to wire them through.
export default function SavedRecipesSection({ viewModel }: SavedRecipesSectionProps) {
  return (
    <RecipeBrowserSection viewModel={viewModel} enableReorder showRemoveFromFolder />
  );
}
