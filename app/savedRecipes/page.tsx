"use client";

import SavedRecipesHeader from './components/SavedRecipesHeader';
import SavedRecipesSection from './components/SavedRecipesSection';
import SavedRecipesModals from './components/SavedRecipesModals';
import { useSavedRecipesPage } from './hooks/useSavedRecipesPage';
import appStyles from '../styles.module.scss';

export default function RecipesPage() {
  const viewModel = useSavedRecipesPage();

  return (
    <div className={appStyles.page}>
      <SavedRecipesHeader viewModel={viewModel} />
      <SavedRecipesSection viewModel={viewModel} />
      <SavedRecipesModals viewModel={viewModel} />
    </div>
  );
}
