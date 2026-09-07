"use client";

import { useState } from 'react';
import RecipeLibraryRail from './components/RecipeLibraryRail';
import SavedRecipesToolbar from './components/SavedRecipesToolbar';
import SavedRecipesSection from './components/SavedRecipesSection';
import SavedRecipesModals from './components/SavedRecipesModals';
import { useSavedRecipesPage } from './hooks/useSavedRecipesPage';
import appStyles from '../styles.module.scss';
import styles from './styles.module.scss';

export default function RecipesPage() {
  const viewModel = useSavedRecipesPage();
  // Narrow screens have no room for a permanent rail, so it slides over instead.
  const [isRailOpen, setIsRailOpen] = useState(false);

  return (
    <div className={appStyles.page}>
      <header className={appStyles.pageHeader}>
        <p className={appStyles.pageEyebrow}>Your recipe space, simplified</p>
        <h1 className={appStyles.pageTitle}>Saved Recipes</h1>
      </header>

      <div className={styles.libraryShell}>
        <RecipeLibraryRail viewModel={viewModel} isOpen={isRailOpen} onClose={() => setIsRailOpen(false)} />

        {isRailOpen && (
          <button
            type="button"
            className={styles.railScrim}
            onClick={() => setIsRailOpen(false)}
            aria-label="Close browse panel"
          />
        )}

        <div className={styles.libraryMain}>
          <SavedRecipesToolbar viewModel={viewModel} onOpenRail={() => setIsRailOpen(true)} />
          <SavedRecipesSection viewModel={viewModel} />
        </div>
      </div>

      <SavedRecipesModals viewModel={viewModel} />
    </div>
  );
}
