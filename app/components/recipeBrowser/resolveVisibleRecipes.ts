import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
} from '../../savedRecipes/types';
import { matchesRecipeSearch } from '../recipeFolders/useFolderSearch';
import { mapCustomRecipeToRecipe } from '../../savedRecipes/utils';

export type RecipeSortOption = 'custom' | 'shuffle' | 'az' | 'time' | 'rating';

export type BrowserViewKind =
  | 'all'
  | 'myRecipes'
  | 'favorites'
  | 'wantToTry'
  | 'folder'
  | 'combined'
  | 'none';

export interface BrowserCard {
  key: string;
  id: string | number;
  title: string;
  image?: string;
  isMyRecipe: boolean;
  cookTime?: number;
  spoonacularScore?: number;
  ratingRecipeId?: string;
  unoptimizedImage?: boolean;
  // Only folder views carry this — it's what "remove from folder" needs.
  folderRecipe?: ResolvedFolderRecipe;
}

export interface ResolvedBrowserView {
  kind: BrowserViewKind;
  cards: BrowserCard[];
  // Order is only meaningful in a single unsearched list under its own custom sort;
  // anywhere else a drag would write an order the user can't see.
  reorderable: boolean;
}

export interface ResolveVisibleRecipesParams {
  singleSelectionKey: string | null;
  selectedFilterKeys: Set<string>;
  myRecipes: CustomRecipe[];
  savedRecipes: Recipe[];
  wantToTry: Recipe[];
  activeFolder: FolderWithResolvedRecipes | null;
  allSavedResults: Recipe[];
  combinedFilterResults: Recipe[];
  recipeSearch: string;
  recipeSort: RecipeSortOption;
  // Defaults to one seed per page load, so the shuffle holds still until the next visit.
  shuffleSeed?: number;
  getUserRating?: (recipeId: string | number, isMyRecipe?: boolean) => number | undefined;
}

const recipeCard = (recipe: Recipe, key: string): BrowserCard => ({
  key,
  id: recipe.id,
  title: recipe.title,
  image: recipe.image,
  isMyRecipe: Boolean(recipe.isMyRecipe),
  cookTime: recipe.readyInMinutes,
  spoonacularScore: recipe.spoonacularScore,
});

const customCard = (recipe: CustomRecipe): BrowserCard => {
  const id = String(recipe.recipeId || recipe.id || '');
  return {
    key: id,
    id,
    title: recipe.name,
    image: recipe.imageUrl,
    isMyRecipe: true,
    cookTime: recipe.cookTime ?? 0,
    ratingRecipeId: id,
  };
};

const folderCard = (recipe: ResolvedFolderRecipe): BrowserCard => ({
  key: `${recipe.recipeId}-${recipe.isMyRecipe ? 'mine' : 'ext'}`,
  id: recipe.recipeId,
  title: recipe.title,
  image: recipe.image,
  isMyRecipe: recipe.isMyRecipe,
  cookTime: recipe.readyInMinutes,
  spoonacularScore: recipe.spoonacularScore,
  ratingRecipeId: recipe.recipeId,
  unoptimizedImage: recipe.isMyRecipe,
  folderRecipe: recipe,
});

// Ingredients ride along only for search; they aren't part of the card itself.
const searchable = (search: string, title: string, ingredients?: string[]) =>
  matchesRecipeSearch(search, title, ingredients);

const SESSION_SEED = Math.floor(Math.random() * 2 ** 31);

// Seeded hash so a card keeps its slot across re-renders and cache updates.
function shuffleRank(key: string, seed: number): number {
  let hash = seed;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 2654435761);
  return hash >>> 0;
}

function sortCards(
  cards: BrowserCard[],
  sort: RecipeSortOption,
  shuffleSeed: number,
  getUserRating?: ResolveVisibleRecipesParams['getUserRating']
): BrowserCard[] {
  if (sort === 'custom') return cards;
  const sorted = [...cards];

  if (sort === 'shuffle') return sorted.sort((a, b) => shuffleRank(a.key, shuffleSeed) - shuffleRank(b.key, shuffleSeed));

  if (sort === 'az') return sorted.sort((a, b) => a.title.localeCompare(b.title));

  if (sort === 'time') {
    // A recipe with no cook time sorts last rather than pretending to be instant.
    const minutes = (card: BrowserCard) => (card.cookTime && card.cookTime > 0 ? card.cookTime : Infinity);
    return sorted.sort((a, b) => minutes(a) - minutes(b));
  }

  const score = (card: BrowserCard) =>
    getUserRating?.(card.ratingRecipeId ?? card.id, card.isMyRecipe) || card.spoonacularScore || 0;
  return sorted.sort((a, b) => score(b) - score(a));
}

/**
 * The single answer to "which recipes is this view showing" — the grid renders it and the
 * toolbar counts it, so the number above the grid can never disagree with the grid.
 */
export function resolveVisibleRecipes({
  singleSelectionKey,
  selectedFilterKeys,
  myRecipes,
  savedRecipes,
  wantToTry,
  activeFolder,
  allSavedResults,
  combinedFilterResults,
  recipeSearch,
  recipeSort,
  shuffleSeed = SESSION_SEED,
  getUserRating,
}: ResolveVisibleRecipesParams): ResolvedBrowserView {
  const searching = Boolean(recipeSearch.trim());

  const view = ((): { kind: BrowserViewKind; cards: BrowserCard[]; reorderable: boolean } => {
    if (selectedFilterKeys.size === 0) return { kind: 'none', cards: [], reorderable: false };

    if (selectedFilterKeys.size >= 2) {
      return {
        kind: 'combined',
        cards: combinedFilterResults
          .filter((recipe) => searchable(recipeSearch, recipe.title, recipe.ingredients))
          .map((recipe) => recipeCard(recipe, `${recipe.id}-${recipe.isMyRecipe ? 'mine' : 'ext'}`)),
        reorderable: false,
      };
    }

    if (singleSelectionKey === 'all') {
      return {
        kind: 'all',
        cards: allSavedResults
          .filter((recipe) => searchable(recipeSearch, recipe.title, recipe.ingredients))
          .map((recipe) => recipeCard(recipe, `${recipe.id}-${recipe.isMyRecipe ? 'mine' : 'ext'}`)),
        reorderable: false,
      };
    }

    if (singleSelectionKey === 'myRecipes') {
      return {
        kind: 'myRecipes',
        cards: myRecipes
          .filter((recipe) =>
            searchable(recipeSearch, recipe.name, mapCustomRecipeToRecipe(recipe).ingredients)
          )
          .map(customCard),
        reorderable: true,
      };
    }

    if (singleSelectionKey === 'favorites' || singleSelectionKey === 'wantToTry') {
      const source = singleSelectionKey === 'favorites' ? savedRecipes : wantToTry;
      return {
        kind: singleSelectionKey,
        cards: source
          .filter((recipe) => searchable(recipeSearch, recipe.title, recipe.ingredients))
          .map((recipe) => recipeCard(recipe, String(recipe.docId || recipe.id))),
        reorderable: true,
      };
    }

    if (activeFolder) {
      return {
        kind: 'folder',
        cards: activeFolder.resolvedRecipes
          .filter((recipe) => searchable(recipeSearch, recipe.title, recipe.ingredients))
          .map(folderCard),
        reorderable: true,
      };
    }

    return { kind: 'none', cards: [], reorderable: false };
  })();

  return {
    kind: view.kind,
    cards: sortCards(view.cards, recipeSort, shuffleSeed, getUserRating),
    // Searching or sorting hides part of the list, or reorders it for display only —
    // either way the dragged position wouldn't be the position that gets saved.
    reorderable: view.reorderable && !searching && recipeSort === 'custom' && view.cards.length > 1,
  };
}
