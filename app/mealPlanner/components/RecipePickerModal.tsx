import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, useMediaQuery, useTheme } from '@mui/material';
import RecipeBrowserHeader from '../../components/recipeBrowser/RecipeBrowserHeader';
import RecipeBrowserSection from '../../components/recipeBrowser/RecipeBrowserSection';
import type { RecipePickerModalProps } from './types';
import styles from './RecipePickerModal.module.scss';

export default function RecipePickerModal({
  open,
  activeMealType,
  viewModel,
  onClose,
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
        {/* Search-only, no folder CRUD or reorder — but subfolders nest like Saved Recipes,
            and cards select instead of navigate. */}
        <RecipeBrowserHeader viewModel={viewModel} showSubfolders />
        <RecipeBrowserSection viewModel={viewModel} onSelectRecipe={onSelectRecipe} />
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
