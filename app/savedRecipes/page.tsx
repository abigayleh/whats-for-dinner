"use client";

import SavedRecipesHeader from './components/SavedRecipesHeader';
import SavedRecipesSection from './components/SavedRecipesSection';
import SavedRecipesModals from './components/SavedRecipesModals';
import { useSavedRecipesPage } from './hooks/useSavedRecipesPage';
import styles from '../styles.module.scss';

export default function RecipesPage() {
  const viewModel = useSavedRecipesPage();

  return (
    <div className={styles.page}>
      <SavedRecipesHeader viewModel={viewModel} />
      <SavedRecipesSection viewModel={viewModel} />
      <SavedRecipesModals viewModel={viewModel} />
    </div>
  );
}
