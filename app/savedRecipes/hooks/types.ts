import type { ChangeEvent } from 'react';
import type {
  CustomRecipe,
  EditableIngredient,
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
  isEditOpen: boolean;
  isSavingEdit: boolean;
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
  folderSearch: string;
  recipeSearch: string;
  folderSort: FolderSortOption;
  editRecipeId: string;
  editTitle: string;
  editImageUrl: string;
  editIngredients: EditableIngredient[];
  editSteps: string[];
  ingredientNameInput: string;
  ingredientQuantityInput: string;
  ingredientMeasurementInput: string;
  stepInput: string;
  visibleFolders: FolderWithResolvedRecipes[];
  singleSelectionKey: string | null;
  activeFolder: FolderWithResolvedRecipes | null;
}

export interface SavedRecipesHookActions {
  setFolderSearch: (value: string) => void;
  setRecipeSearch: (value: string) => void;
  setFolderSort: (value: FolderSortOption) => void;
  toggleFilterKey: (key: string) => void;
  setIsCreateFolderOpen: (value: boolean) => void;
  openEditModal: (recipe: CustomRecipe) => void;
  closeEditModal: () => void;
  handleEditImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  setEditTitle: (value: string) => void;
  setIngredientNameInput: (value: string) => void;
  setIngredientQuantityInput: (value: string) => void;
  setIngredientMeasurementInput: (value: string) => void;
  setStepInput: (value: string) => void;
  addEditIngredient: () => void;
  removeEditIngredient: (index: number) => void;
  addEditStep: () => void;
  removeEditStep: (index: number) => void;
  handleSaveEdit: () => Promise<void>;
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
  handleRemoveFolderRecipe: (folder: FolderWithResolvedRecipes, recipe: ResolvedFolderRecipe) => Promise<void>;
  reorderFolders: (nextOrder: FolderWithResolvedRecipes[]) => Promise<void>;
  reorderMyRecipesList: (nextOrder: CustomRecipe[]) => Promise<void>;
  reorderFavoritesList: (nextOrder: Recipe[]) => Promise<void>;
  reorderWantToTryList: (nextOrder: Recipe[]) => Promise<void>;
  reorderActiveFolderRecipes: (nextOrder: ResolvedFolderRecipe[]) => Promise<void>;
}

export interface SavedRecipesHookResult extends SavedRecipesHookState, SavedRecipesHookActions {}