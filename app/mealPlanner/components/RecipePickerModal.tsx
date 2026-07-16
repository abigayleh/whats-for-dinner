import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, useMediaQuery, useTheme } from '@mui/material';
import SavedRecipesPickerSection from '../../components/SavedRecipesPickerSection';
import type { RecipePickerModalProps } from './types';
import type { FolderSortOption } from '../../components/recipeFolders/types';
import styles from './RecipePickerModal.module.scss';

export default function RecipePickerModal({
  open,
  loading,
  activeMealType,
  pickerTab,
  myRecipeOptions,
  favoriteOptions,
  wantToTryOptions,
  folderGroups,
  onReorderFolders,
  onClose,
  onTabChange,
  onSelectRecipe,
  servingsModalOpen,
  pendingRecipeSelection,
  pendingServings,
  onPendingServingsChange,
  onConfirmSelection,
  onCancelSelection,
}: RecipePickerModalProps) {
  const theme = useTheme();
  // Phones get a full-screen picker so the recipe grid has room instead of a cramped card.
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [activeSection, setActiveSection] = useState<string>('myRecipes');
  const [folderSearch, setFolderSearch] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [folderSort, setFolderSort] = useState<FolderSortOption>('custom');

  useEffect(() => {
    if (!open) {
      setFolderSearch('');
      setRecipeSearch('');
      return;
    }

    if (pickerTab === 'folders') {
      const firstFolder = folderGroups[0];
      setActiveSection(firstFolder ? `folder:${firstFolder.id || firstFolder.name}` : 'myRecipes');
      return;
    }

    setActiveSection(pickerTab);
  }, [open, pickerTab, folderGroups]);

  const handleSectionChange = (section: string) => {
    setActiveSection(section);

    if (section === 'myRecipes' || section === 'favorites' || section === 'wantToTry') {
      onTabChange(section);
      return;
    }

    if (section.startsWith('folder:')) {
      onTabChange('folders');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      fullScreen={fullScreen}
      maxWidth="lg"
      PaperProps={{
        className: styles.mainDialogPaper,
      }}
    >
      <DialogTitle className={styles.mainDialogTitle}>Select recipe for {activeMealType || 'meal'}</DialogTitle>
      <DialogContent dividers className={styles.mainDialogContent}>
        <SavedRecipesPickerSection
          loading={loading}
          activeSection={activeSection}
          folderSearch={folderSearch}
          recipeSearch={recipeSearch}
          folderSort={folderSort}
          myRecipeOptions={myRecipeOptions}
          favoriteOptions={favoriteOptions}
          wantToTryOptions={wantToTryOptions}
          folderGroups={folderGroups}
          onActiveSectionChange={handleSectionChange}
          onFolderSearchChange={setFolderSearch}
          onRecipeSearchChange={setRecipeSearch}
          onFolderSortChange={setFolderSort}
          onReorderFolders={onReorderFolders}
          onSelectRecipe={onSelectRecipe}
          compact
        />
      </DialogContent>
      <DialogActions className={styles.mainDialogActions}>
        <Button onClick={onClose} variant="outlined" className={styles.closeActionBtn}>Close</Button>
      </DialogActions>

      <Dialog
        open={servingsModalOpen}
        onClose={onCancelSelection}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          className: styles.servingsDialogPaper,
        }}
      >
        <DialogTitle className={styles.servingsDialogTitle}>Number of servings</DialogTitle>
        <DialogContent className={styles.servingsDialogContent}>
          <TextField
            autoFocus
            margin="dense"
            label="Servings"
            type="number"
            fullWidth
            className={styles.servingsInput}
            value={pendingServings}
            inputProps={{ min: 1, step: 1 }}
            onChange={(event) => {
              const nextServings = Number.parseInt(event.target.value, 10);
              onPendingServingsChange(Number.isNaN(nextServings) ? 1 : Math.max(1, nextServings));
            }}
            helperText={pendingRecipeSelection ? `For ${pendingRecipeSelection.title}` : undefined}
          />
        </DialogContent>
        <DialogActions className={styles.servingsDialogActions}>
          <Button onClick={onCancelSelection} className={styles.secondaryActionBtn}>Cancel</Button>
          <Button onClick={onConfirmSelection} className={styles.primaryActionBtn}>Add to Calendar</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
