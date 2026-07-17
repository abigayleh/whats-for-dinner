import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
} from '../types';
import type { FolderSortOption } from '../../components/recipeFolders/types';

export type { FolderSortOption };

export interface SavedRecipesHookState {
  savedRecipes: Recipe[];
  wantToTry: Recipe[];
  myRecipes: CustomRecipe[];
  folders: FolderWithResolvedRecipes[];
  loading: boolean;
  deletingRecipeId: string | null;
  isDeleteOpen: boolean;
  recipePendingDelete: CustomRecipe | null;
  isFolderEditOpen: boolean;
  isFolderDeleteOpen: boolean;
  folderPendingAction: FolderWithResolvedRecipes | null;
  folderNameInput: string;
  isSavingFolderEdit: boolean;
  isDeletingFolder: boolean;
  isCreateFolderOpen: boolean;
  newFolderName: string;
  isCreatingFolder: boolean;
  isRecipeFolderModalOpen: boolean;
  folderTargetRecipeId: string;
  savingRecipeFolderId: string | null;
  removingFolderRecipeKey: string | null;
  selectedFilterKeys: Set<string>;
  combinedFilterResults: Recipe[];
  // Deduped union of My Recipes + Favorites + Want to Try, for the "All Recipes" tab.
  allSavedResults: Recipe[];
  folderSearch: string;
  recipeSearch: string;
  folderSort: FolderSortOption;
  visibleFolders: FolderWithResolvedRecipes[];
  singleSelectionKey: string | null;
  activeFolder: FolderWithResolvedRecipes | null;
  // The top-level folder whose subfolder row is showing — the active folder itself, or its parent
  // when a subfolder is selected.
  activeTopFolder: FolderWithResolvedRecipes | null;
  activeSubfolders: FolderWithResolvedRecipes[];
  // Set only while the create modal is making a subfolder, so it can name the parent.
  createFolderParentName: string | null;
  subfolderCountForPendingDelete: number;
}

export interface SavedRecipesHookActions {
  setFolderSearch: (value: string) => void;
  setRecipeSearch: (value: string) => void;
  setFolderSort: (value: FolderSortOption) => void;
  toggleFilterKey: (key: string) => void;
  openCreateFolderModal: (parentId?: string) => void;
  openDeleteModal: (recipe: CustomRecipe) => void;
  closeDeleteModal: () => void;
  handleConfirmDelete: () => Promise<void>;
  openFolderEditModal: (folder: FolderWithResolvedRecipes) => void;
  closeFolderEditModal: () => void;
  setFolderNameInput: (value: string) => void;
  handleConfirmFolderEdit: () => Promise<void>;
  openFolderDeleteModal: (folder: FolderWithResolvedRecipes) => void;
  closeFolderDeleteModal: () => void;
  handleConfirmFolderDelete: () => Promise<void>;
  closeCreateFolderModal: () => void;
  setNewFolderName: (value: string) => void;
  handleCreateFolder: () => Promise<void>;
  openRecipeFolderModal: (recipeId: string) => void;
  closeRecipeFolderModal: () => void;
  toggleMyRecipeSavedStatus: (recipeId: string, recipeType: 'favorite' | 'wantToTry') => Promise<void>;
  handleFavoriteToggled: (recipeId: string, isFavorite: boolean, snapshot?: Recipe) => void;
  handleWantToTryToggled: (recipeId: string, isWantToTry: boolean, snapshot?: Recipe) => void;
  handleSaveMyRecipeToFolder: (folderId?: string) => Promise<void>;
  handleFolderToggled: (
    folderId: string,
    recipeId: string,
    isMyRecipe: boolean,
    added: boolean,
    snapshot?: Recipe
  ) => void;
  handleRemoveFolderRecipe: (folder: FolderWithResolvedRecipes, recipe: ResolvedFolderRecipe) => Promise<void>;
  reorderFolders: (nextOrder: FolderWithResolvedRecipes[]) => Promise<void>;
  reorderMyRecipesList: (nextOrder: CustomRecipe[]) => Promise<void>;
  reorderFavoritesList: (nextOrder: Recipe[]) => Promise<void>;
  reorderWantToTryList: (nextOrder: Recipe[]) => Promise<void>;
  reorderActiveFolderRecipes: (nextOrder: ResolvedFolderRecipe[]) => Promise<void>;
  // Your saved 0–100 rating for a recipe, or undefined if you haven't rated it.
  getUserRating: (recipeId: string | number, isMyRecipe?: boolean) => number | undefined;
}

export interface SavedRecipesHookResult extends SavedRecipesHookState, SavedRecipesHookActions {}