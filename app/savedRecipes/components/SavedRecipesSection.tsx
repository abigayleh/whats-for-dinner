"use client";

import RecipeBrowserSection from '../../components/recipeBrowser/RecipeBrowserSection';
import type { SavedRecipesSectionProps } from './types';

// Saved Recipes cards navigate, reorder, expose save actions, and can be removed from a folder.
export default function SavedRecipesSection({ viewModel }: SavedRecipesSectionProps) {
  return (
    <RecipeBrowserSection viewModel={viewModel} enableReorder showSaveActions showRemoveFromFolder />
  );
}
