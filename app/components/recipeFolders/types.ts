export type FolderSortOption = 'custom' | 'a-z' | 'mostRecipes';

export interface FolderSearchOptions<F> {
  folders: F[];
  folderSearch: string;
  folderSort: FolderSortOption;
  getFolderName: (folder: F) => string;
  getFolderOrder: (folder: F) => number | undefined;
  getFolderRecipeCount: (folder: F) => number;
}
