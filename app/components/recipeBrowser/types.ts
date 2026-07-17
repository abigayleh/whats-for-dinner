import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
} from '../../savedRecipes/types';
import type { FolderSortOption } from '../recipeFolders/types';

// The browsing slice shared by the Saved Recipes page and the Meal Planner picker.
// Saved Recipes' full view-model satisfies this structurally; the picker supplies only
// the browsing essentials and leaves the optional page-specific handlers undefined.
export interface RecipeBrowserViewModel {
  loading: boolean;
  myRecipes: CustomRecipe[];
  savedRecipes: Recipe[];
  wantToTry: Recipe[];
  folders: FolderWithResolvedRecipes[];

  folderSearch: string;
  recipeSearch: string;
  folderSort: FolderSortOption;
  setFolderSearch: (value: string) => void;
  setRecipeSearch: (value: string) => void;
  setFolderSort: (value: FolderSortOption) => void;

  selectedFilterKeys: Set<string>;
  toggleFilterKey: (key: string) => void;
  singleSelectionKey: string | null;
  visibleFolders: FolderWithResolvedRecipes[];
  activeFolder: FolderWithResolvedRecipes | null;
  activeTopFolder: FolderWithResolvedRecipes | null;
  activeSubfolders: FolderWithResolvedRecipes[];
  combinedFilterResults: Recipe[];
  allSavedResults: Recipe[];

  // Present on Saved Recipes, omitted by the picker (which turns the matching config off).
  getUserRating?: (recipeId: string | number, isMyRecipe?: boolean) => number | undefined;
  reorderFolders?: (nextOrder: FolderWithResolvedRecipes[]) => Promise<void>;
  reorderMyRecipesList?: (nextOrder: CustomRecipe[]) => Promise<void>;
  reorderFavoritesList?: (nextOrder: Recipe[]) => Promise<void>;
  reorderWantToTryList?: (nextOrder: Recipe[]) => Promise<void>;
  reorderActiveFolderRecipes?: (nextOrder: ResolvedFolderRecipe[]) => Promise<void>;
  handleFavoriteToggled?: (recipeId: string, isFavorite: boolean, snapshot?: Recipe) => void;
  handleWantToTryToggled?: (recipeId: string, isWantToTry: boolean, snapshot?: Recipe) => void;
  handleFolderToggled?: (
    folderId: string,
    recipeId: string,
    isMyRecipe: boolean,
    added: boolean,
    snapshot?: Recipe
  ) => void;
  handleRemoveFolderRecipe?: (folder: FolderWithResolvedRecipes, recipe: ResolvedFolderRecipe) => Promise<void>;
  removingFolderRecipeKey?: string | null;
  openFolderEditModal?: (folder: FolderWithResolvedRecipes) => void;
  openFolderDeleteModal?: (folder: FolderWithResolvedRecipes) => void;
  openCreateFolderModal?: (parentId?: string) => void;
}

// What a picker card hands back when clicked. Minimal on purpose — every card source
// (my recipes, favorites, want-to-try, folder recipes) can supply these four fields.
export interface RecipeBrowserSelection {
  id: string;
  title: string;
  image: string;
  isMyRecipe: boolean;
}

export interface RecipeBrowserHeaderProps {
  viewModel: RecipeBrowserViewModel;
  // The "Saved Recipes" page title block — the picker has the modal's own title instead.
  showPageHeader?: boolean;
  // Create/edit/delete folder controls + the Add Recipe link.
  showFolderCrud?: boolean;
  showSubfolders?: boolean;
  enableReorder?: boolean;
}

export interface RecipeBrowserSectionProps {
  viewModel: RecipeBrowserViewModel;
  // When set, cards become select-buttons that call this instead of navigating.
  onSelectRecipe?: (recipe: RecipeBrowserSelection) => void;
  enableReorder?: boolean;
  showSaveActions?: boolean;
  showRemoveFromFolder?: boolean;
}
