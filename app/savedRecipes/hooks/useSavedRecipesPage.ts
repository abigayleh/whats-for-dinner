"use client";

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../AuthContext';
import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
  SavedRecipesCacheData,
  SpoonacularBulkRecipe,
  UserFolder,
  UserRecipes,
} from '../types';
import type { SavedRecipesHookResult } from './types';
import { buildUserRatingMap, mapCustomRecipeToRecipe, mapFolderRecipeToRecipe, userRatingKey } from '../utils';
import { getSpoonacularRecipesByIds } from '../../utils/spoonacularRecipeCache';
import type { FolderSortOption } from '../../components/recipeFolders/types';
import { useFolderSearch } from '../../components/recipeFolders/useFolderSearch';
import { useFolderOrdering } from '../../components/recipeFolders/useFolderOrdering';
import { useListOrdering } from './useListOrdering';
import { getSpoonacularIngredientNames } from '../../components/recipeFolders/spoonacularIngredients';

const isFolderKey = (key: string) => key.startsWith('folder:');

// "All Recipes" is a standalone view — the deduped union of every saved list. It can't
// combine with a tab or folder, so a stored selection that pairs it with anything is invalid.
const ALL_KEY = 'all';

// A selection is at most one core tab plus at most one folder; later keys of a kind win.
// 'all' overrides everything: if present, it's the only key.
const normalizeFilterKeys = (keys: string[]) => {
  if (keys.includes(ALL_KEY)) return new Set([ALL_KEY]);
  const core = keys.filter((key) => !isFolderKey(key)).slice(-1);
  const folder = keys.filter(isFolderKey).slice(-1);
  return new Set([...core, ...folder]);
};

export function useSavedRecipesPage(): SavedRecipesHookResult {
  const {
    user,
    addRecipeToUser,
    getUserRecipes,
    getMyRecipes,
    getUserFolders,
    createUserFolder,
    updateUserFolderName,
    deleteUserFolder,
    reorderUserFolders,
    addRecipeToFolder,
    removeRecipeFromFolder,
    reorderFolderRecipes,
    reorderMyRecipes,
    reorderFavoriteRecipes,
    reorderWantToTryRecipes,
    deleteMyRecipe,
  } = useAuth();

  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [wantToTry, setWantToTry] = useState<Recipe[]>([]);
  const [myRecipes, setMyRecipes] = useState<CustomRecipe[]>([]);
  const [folders, setFolders] = useState<FolderWithResolvedRecipes[]>([]);
  const [userRecipeDocs, setUserRecipeDocs] = useState<UserRecipes[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingRecipeId, setDeletingRecipeId] = useState<string | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [recipePendingDelete, setRecipePendingDelete] = useState<CustomRecipe | null>(null);
  const [isFolderEditOpen, setIsFolderEditOpen] = useState(false);
  const [isFolderDeleteOpen, setIsFolderDeleteOpen] = useState(false);
  const [folderPendingAction, setFolderPendingAction] = useState<FolderWithResolvedRecipes | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [isSavingFolderEdit, setIsSavingFolderEdit] = useState(false);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [createFolderParentId, setCreateFolderParentId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [isRecipeFolderModalOpen, setIsRecipeFolderModalOpen] = useState(false);
  const [folderTargetRecipeId, setFolderTargetRecipeId] = useState('');
  const [savingRecipeFolderId, setSavingRecipeFolderId] = useState<string | null>(null);
  const [removingFolderRecipeKey, setRemovingFolderRecipeKey] = useState<string | null>(null);
  const [selectedFilterKeys, setSelectedFilterKeys] = useState<Set<string>>(new Set());
  const [folderSearch, setFolderSearch] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [folderSort, setFolderSort] = useState<FolderSortOption>('custom');

  // Only top-level folders get tabs in the main row; subfolders surface under their parent.
  const topLevelFolders = folders.filter((folder) => !folder.parentId);

  const visibleFolders = useFolderSearch({
    folders: topLevelFolders,
    folderSearch,
    folderSort,
    getFolderName: (folder) => folder.name,
    getFolderOrder: (folder) => folder.order,
    getFolderRecipeCount: (folder) => folder.resolvedRecipes.length,
  });

  const { reorderFolders } = useFolderOrdering(folders, setFolders, reorderUserFolders);

  const { reorder: reorderMyRecipesList } = useListOrdering(myRecipes, setMyRecipes, (nextOrder) =>
    reorderMyRecipes(nextOrder.map((recipe) => String(recipe.id || '')))
  );

  const { reorder: reorderFavoritesList } = useListOrdering(savedRecipes, setSavedRecipes, (nextOrder) =>
    reorderFavoriteRecipes(nextOrder.map((recipe) => String(recipe.docId || '')))
  );

  const { reorder: reorderWantToTryList } = useListOrdering(wantToTry, setWantToTry, (nextOrder) =>
    reorderWantToTryRecipes(nextOrder.map((recipe) => String(recipe.docId || '')))
  );

  // Exactly one filter selected behaves like the old single-tab view (including drag-to-reorder).
  const singleSelectionKey = selectedFilterKeys.size === 1 ? Array.from(selectedFilterKeys)[0] : null;
  // At most one folder can ever be selected (see toggleFilterKey), but it may still be combined
  // with Favorites/Want to Try/My Recipes — so this stays set even when size > 1.
  const activeFolderKey = Array.from(selectedFilterKeys).find((key) => key.startsWith('folder:')) || null;
  const activeFolder = activeFolderKey
    ? folders.find((folder) => `folder:${folder.id || folder.name}` === activeFolderKey) || null
    : null;

  // The subfolder row belongs to the selected folder's parent when a subfolder is active, so it
  // stays put while moving between children instead of collapsing on every selection.
  const activeTopFolder = activeFolder?.parentId
    ? folders.find((folder) => folder.id === activeFolder.parentId) || null
    : activeFolder;

  const activeSubfolders = activeTopFolder?.id
    ? folders
        .filter((folder) => folder.parentId === activeTopFolder.id)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  const createFolderParentName = createFolderParentId
    ? folders.find((folder) => folder.id === createFolderParentId)?.name || null
    : null;

  // Deleting a parent takes its subfolders with it — the confirm modal says how many.
  const subfolderCountForPendingDelete = folderPendingAction?.id
    ? folders.filter((folder) => folder.parentId === folderPendingAction.id).length
    : 0;

  // "All Recipes": the deduped union of My Recipes + Favorites + Want to Try, in that order.
  // Rendered as a flat grid with no reorder, since no single list's order is authoritative.
  const allSavedResults: Recipe[] = (() => {
    const map = new Map<string, Recipe>();
    const add = (recipe: Recipe) => {
      const key = `${recipe.id}:${Boolean(recipe.isMyRecipe)}`;
      if (!map.has(key)) map.set(key, recipe);
    };
    myRecipes.forEach((recipe) => add({ ...mapCustomRecipeToRecipe(recipe), isMyRecipe: true }));
    savedRecipes.forEach(add);
    wantToTry.forEach(add);
    return Array.from(map.values());
  })();

  // Two or more filters combine as an intersection (AND) — a recipe must belong to every
  // selected set. Reordering doesn't apply here since no single list's order is authoritative.
  const combinedFilterResults: Recipe[] = (() => {
    if (selectedFilterKeys.size < 2) return [];

    const membership = new Map<string, { recipe: Recipe; sets: Set<string> }>();
    const track = (key: string, recipe: Recipe, setKey: string) => {
      const entry = membership.get(key) || { recipe, sets: new Set<string>() };
      entry.sets.add(setKey);
      membership.set(key, entry);
    };

    myRecipes.forEach((recipe) => {
      const mapped = mapCustomRecipeToRecipe(recipe);
      track(`${mapped.id}:true`, mapped, 'myRecipes');
    });
    savedRecipes.forEach((recipe) => {
      track(`${recipe.id}:${Boolean(recipe.isMyRecipe)}`, recipe, 'favorites');
    });
    wantToTry.forEach((recipe) => {
      track(`${recipe.id}:${Boolean(recipe.isMyRecipe)}`, recipe, 'wantToTry');
    });
    folders.forEach((folder) => {
      const folderKey = `folder:${folder.id || folder.name}`;
      folder.resolvedRecipes.forEach((recipe) => {
        track(`${recipe.recipeId}:${Boolean(recipe.isMyRecipe)}`, mapFolderRecipeToRecipe(recipe), folderKey);
      });
    });

    return Array.from(membership.values())
      .filter(({ sets }) => Array.from(selectedFilterKeys).every((key) => sets.has(key)))
      .map(({ recipe }) => recipe)
      .sort((a, b) => a.title.localeCompare(b.title));
  })();

  const reorderActiveFolderRecipes = async (nextOrder: ResolvedFolderRecipe[]) => {
    if (!activeFolder?.id) return;
    const folderId = activeFolder.id;
    const previousFolders = folders;
    const nextRecipeRefs = nextOrder.map((recipe) => ({
      recipeId: recipe.recipeId,
      isMyRecipe: recipe.isMyRecipe,
    }));

    setFolders((prev) =>
      prev.map((folder) =>
        (folder.id || folder.name) === (activeFolder.id || activeFolder.name)
          ? { ...folder, recipes: nextRecipeRefs, resolvedRecipes: nextOrder }
          : folder
      )
    );

    try {
      await reorderFolderRecipes(folderId, nextRecipeRefs);
    } catch (error) {
      console.error('Error reordering folder recipes:', error);
      setFolders(previousFolders);
      alert('Could not save the new order. Please try again.');
    }
  };

  const getFilterCacheKey = () => {
    if (!user?.uid) return null;
    return `savedRecipesFilters:${user.uid}`;
  };

  const readCache = (): SavedRecipesCacheData | null => {
    // Cache disabled for Saved Recipes page
    return null;
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const writeCache = (cacheData?: SavedRecipesCacheData) => {
    // Cache disabled for Saved Recipes page
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const cacheKey = getFilterCacheKey();
    if (!cacheKey) return;

    const cachedRaw = sessionStorage.getItem(cacheKey);
    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw);
        if (Array.isArray(parsed)) {
          setSelectedFilterKeys(normalizeFilterKeys(parsed));
          return;
        }
      } catch {
        // Ignore malformed cache and fall through to the default below.
      }
    }
    setSelectedFilterKeys(new Set([ALL_KEY]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const toggleFilterKey = (key: string) => {
    setSelectedFilterKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else if (key === ALL_KEY) {
        // All Recipes is standalone — selecting it clears every other tab/folder.
        next.clear();
        next.add(key);
      } else {
        // Any other selection leaves the All view, and keeps at most one core tab and one
        // folder — a new selection replaces the other of its kind.
        next.delete(ALL_KEY);
        Array.from(next)
          .filter((existingKey) => isFolderKey(existingKey) === isFolderKey(key))
          .forEach((existingKey) => next.delete(existingKey));
        next.add(key);
      }

      if (typeof window !== 'undefined') {
        const cacheKey = getFilterCacheKey();
        if (cacheKey) {
          if (next.size > 0) {
            sessionStorage.setItem(cacheKey, JSON.stringify(Array.from(next)));
          } else {
            sessionStorage.removeItem(cacheKey);
          }
        }
      }

      return next;
    });
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const cachedData = readCache();
        if (cachedData) {
          setSavedRecipes(cachedData.savedRecipes);
          setWantToTry(cachedData.wantToTry);
          setMyRecipes(cachedData.myRecipes);
          setFolders(cachedData.folders);
          setLoading(false);
          return;
        }

        const [userRecipeData, customRecipeData, folderData] = await Promise.all([
          getUserRecipes(),
          getMyRecipes(),
          getUserFolders(),
        ]);

        const safeUserRecipeData = Array.isArray(userRecipeData) ? userRecipeData : [];
        const safeCustomRecipeData = Array.isArray(customRecipeData) ? customRecipeData : [];
        const safeFolderData = Array.isArray(folderData) ? (folderData as UserFolder[]) : [];
        const sortedCustomRecipeData = [...(safeCustomRecipeData as CustomRecipe[])].sort(
          (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity)
        );
        setMyRecipes(sortedCustomRecipeData);
        setUserRecipeDocs(safeUserRecipeData as UserRecipes[]);

        const favoriteRecipeRefs = safeUserRecipeData
          .filter((d: UserRecipes) => d.favorite)
          .map((d: UserRecipes & { id?: string }) => ({
            recipeId: String(d.recipeId),
            isMyRecipe: Boolean(d.isMyRecipe),
            docId: d.id,
            order: d.favoriteOrder,
            notes: d.notes,
          }))
          .filter((d) => Boolean(d.recipeId));

        const wantToTryRecipeRefs = safeUserRecipeData
          .filter((d: UserRecipes) => d.wantToTry)
          .map((d: UserRecipes & { id?: string }) => ({
            recipeId: String(d.recipeId),
            isMyRecipe: Boolean(d.isMyRecipe),
            docId: d.id,
            order: d.wantToTryOrder,
            notes: d.notes,
          }))
          .filter((d) => Boolean(d.recipeId));

        const favoriteRecipeId = favoriteRecipeRefs
          .filter((d) => !d.isMyRecipe)
          .map((d) => d.recipeId);

        const wantToTryRecipeId = wantToTryRecipeRefs
          .filter((d) => !d.isMyRecipe)
          .map((d) => d.recipeId);

        const folderSpoonacularIds = safeFolderData
          .flatMap((folder) => (Array.isArray(folder.recipes) ? folder.recipes : []))
          .filter((recipeRef) => !recipeRef.isMyRecipe)
          .map((recipeRef) => recipeRef.recipeId)
          .filter(Boolean);

        const allSpoonacularIds = Array.from(
          new Set([...favoriteRecipeId, ...wantToTryRecipeId, ...folderSpoonacularIds])
        );

        const spoonacularMap = await getSpoonacularRecipesByIds<SpoonacularBulkRecipe>(allSpoonacularIds, process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY || '');

        let fetchedFavoriteRecipes: Recipe[] = [];
        let fetchedWantToTryRecipes: Recipe[] = [];
        let resolvedFolders: FolderWithResolvedRecipes[] = [];

        const myRecipeMap = new Map<string, CustomRecipe>();
        (safeCustomRecipeData as CustomRecipe[]).forEach((recipe) => {
          if (recipe.recipeId) myRecipeMap.set(String(recipe.recipeId), recipe);
          if (recipe.id) myRecipeMap.set(String(recipe.id), recipe);
        });

        fetchedFavoriteRecipes = Array.from(
          new Map(
            favoriteRecipeRefs.map((ref) => [`${ref.isMyRecipe ? 'my' : 'ext'}:${ref.recipeId}`, ref])
          ).values()
        )
          .map((ref) => {
            if (ref.isMyRecipe) {
              const myRecipe = myRecipeMap.get(ref.recipeId);
              if (!myRecipe) return null;
              return {
                ...mapCustomRecipeToRecipe(myRecipe),
                docId: ref.docId,
                favoriteOrder: ref.order,
                notes: ref.notes,
              } as Recipe;
            }

            const spoonRecipe = spoonacularMap.get(String(ref.recipeId));
            if (!spoonRecipe) return null;
            return {
              ...spoonRecipe,
              // Keep the id exactly as stored on the userRecipes doc so unfavoriting later
              // targets the same doc instead of silently mismatching.
              id: String(ref.recipeId),
              isMyRecipe: false,
              ingredients: getSpoonacularIngredientNames(spoonRecipe),
              docId: ref.docId,
              favoriteOrder: ref.order,
              notes: ref.notes,
            } as Recipe;
          })
          .filter((recipe): recipe is Recipe => Boolean(recipe))
          .sort((a, b) => (a.favoriteOrder ?? Infinity) - (b.favoriteOrder ?? Infinity));

        fetchedWantToTryRecipes = Array.from(
          new Map(
            wantToTryRecipeRefs.map((ref) => [`${ref.isMyRecipe ? 'my' : 'ext'}:${ref.recipeId}`, ref])
          ).values()
        )
          .map((ref) => {
            if (ref.isMyRecipe) {
              const myRecipe = myRecipeMap.get(ref.recipeId);
              if (!myRecipe) return null;
              return {
                ...mapCustomRecipeToRecipe(myRecipe),
                docId: ref.docId,
                wantToTryOrder: ref.order,
                notes: ref.notes,
              } as Recipe;
            }

            const spoonRecipe = spoonacularMap.get(String(ref.recipeId));
            if (!spoonRecipe) return null;
            return {
              ...spoonRecipe,
              // Keep the id exactly as stored on the userRecipes doc so removing later
              // targets the same doc instead of silently mismatching.
              id: String(ref.recipeId),
              isMyRecipe: false,
              ingredients: getSpoonacularIngredientNames(spoonRecipe),
              docId: ref.docId,
              wantToTryOrder: ref.order,
              notes: ref.notes,
            } as Recipe;
          })
          .filter((recipe): recipe is Recipe => Boolean(recipe))
          .sort((a, b) => (a.wantToTryOrder ?? Infinity) - (b.wantToTryOrder ?? Infinity));

        setSavedRecipes(fetchedFavoriteRecipes);
        setWantToTry(fetchedWantToTryRecipes);

        if (safeFolderData.length > 0) {
          resolvedFolders = safeFolderData.map((folder) => {
            const folderRecipeRefs = Array.isArray(folder.recipes) ? folder.recipes : [];
            const resolvedRecipes: ResolvedFolderRecipe[] = folderRecipeRefs
              .map((recipeRef) => {
                if (recipeRef.isMyRecipe) {
                  const myRecipe = myRecipeMap.get(recipeRef.recipeId);
                  if (!myRecipe) return null;
                  return {
                    recipeId: recipeRef.recipeId,
                    title: myRecipe.name,
                    image: myRecipe.imageUrl || '',
                    isMyRecipe: true,
                    ingredients: (myRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
                    readyInMinutes: myRecipe.cookTime ?? 0,
                  } as ResolvedFolderRecipe;
                }

                const spoonRecipe = spoonacularMap.get(String(recipeRef.recipeId));
                if (!spoonRecipe) return null;
                return {
                  // Keep the id exactly as stored on the folder doc — rebuilding it from the
                  // Spoonacular response caused remove/reorder equality checks against Firestore to
                  // silently miss, so the change never actually persisted.
                  recipeId: String(recipeRef.recipeId),
                  title: spoonRecipe.title,
                  image: spoonRecipe.image,
                  isMyRecipe: false,
                  ingredients: getSpoonacularIngredientNames(spoonRecipe),
                  spoonacularScore: spoonRecipe.spoonacularScore,
                  readyInMinutes: spoonRecipe.readyInMinutes,
                } as ResolvedFolderRecipe;
              })
              .filter((recipe): recipe is ResolvedFolderRecipe => recipe !== null);

            return {
              id: folder.id,
              name: folder.name,
              userId: folder.userId,
              recipes: folderRecipeRefs,
              resolvedRecipes,
              order: folder.order,
              parentId: folder.parentId,
            };
          });

          // Firestore returns folders unordered. Reordering a row rewrites `order` for every
          // folder using its position in this array, so array position must already match the
          // stored ranking — otherwise dragging one row scrambles the other row's saved order.
          resolvedFolders.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        }

        setFolders(resolvedFolders);

        writeCache({
          myRecipes: safeCustomRecipeData as CustomRecipe[],
          savedRecipes: fetchedFavoriteRecipes,
          wantToTry: fetchedWantToTryRecipes,
          folders: resolvedFolders,
        });

        setLoading(false);
      } catch (error) {
        console.error('Error fetching recipe data:', error);
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keeps the Favorites/Want to Try grids in sync immediately when toggled from a card's own
  // save actions (RecipeSaveActions writes to Firestore directly and has no other way to tell
  // this page's local lists to update) — otherwise a card only disappears after a full refetch.
  const handleFavoriteToggled = (recipeId: string, isFavorite: boolean, snapshot?: Recipe) => {
    const normalizedId = String(recipeId);
    setSavedRecipes((prev) => {
      if (!isFavorite) {
        return prev.filter((recipe) => String(recipe.id) !== normalizedId);
      }
      if (prev.some((recipe) => String(recipe.id) === normalizedId) || !snapshot) return prev;
      return [snapshot, ...prev];
    });
  };

  const handleWantToTryToggled = (recipeId: string, isWantToTry: boolean, snapshot?: Recipe) => {
    const normalizedId = String(recipeId);
    setWantToTry((prev) => {
      if (!isWantToTry) {
        return prev.filter((recipe) => String(recipe.id) !== normalizedId);
      }
      if (prev.some((recipe) => String(recipe.id) === normalizedId) || !snapshot) return prev;
      return [snapshot, ...prev];
    });
  };

  const toggleMyRecipeSavedStatus = async (recipeId: string, recipeType: 'favorite' | 'wantToTry') => {
    const normalizedRecipeId = String(recipeId || '').trim();
    if (!normalizedRecipeId) return;

    const matchingRecipe = myRecipes.find(
      (recipe) => String(recipe.recipeId || recipe.id || '') === normalizedRecipeId
    );
    if (!matchingRecipe) return;

    // Keep the id the caller resolved, per the stored-id rule in the folder resolve below.
    const mappedRecipe: Recipe = { ...mapCustomRecipeToRecipe(matchingRecipe), id: normalizedRecipeId };

    const wasFavorite = savedRecipes.some(
      (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
    );
    const wasWantToTry = wantToTry.some(
      (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
    );

    if (recipeType === 'favorite') {
      setSavedRecipes((prev) => {
        const exists = prev.some(
          (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
        );
        if (exists) {
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        }
        return [mappedRecipe, ...prev];
      });
    } else {
      setWantToTry((prev) => {
        const exists = prev.some(
          (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
        );
        if (exists) {
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        }
        return [mappedRecipe, ...prev];
      });
    }

    try {
      await addRecipeToUser(normalizedRecipeId, recipeType, undefined, { isMyRecipe: true });
    } catch (error) {
      if (recipeType === 'favorite') {
        setSavedRecipes((prev) => {
          const exists = prev.some(
            (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
          );
          if (wasFavorite) {
            return exists ? prev : [mappedRecipe, ...prev];
          }
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        });
      } else {
        setWantToTry((prev) => {
          const exists = prev.some(
            (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
          );
          if (wasWantToTry) {
            return exists ? prev : [mappedRecipe, ...prev];
          }
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        });
      }
      console.error(`Error updating my recipe ${recipeType}:`, error);
      alert('Could not update recipe status. Please try again.');
    }
  };

  const openDeleteModal = (recipe: CustomRecipe) => {
    setRecipePendingDelete(recipe);
    setIsDeleteOpen(true);
  };

  const closeDeleteModal = () => {
    if (deletingRecipeId) return;
    setIsDeleteOpen(false);
    setRecipePendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    const currentRecipeId = recipePendingDelete?.recipeId || recipePendingDelete?.id;
    if (!currentRecipeId) return;

    setDeletingRecipeId(currentRecipeId);
    try {
      await deleteMyRecipe(currentRecipeId);
      const nextSavedRecipes = savedRecipes.filter(
        (recipe) => !(recipe.isMyRecipe && String(recipe.id) === String(currentRecipeId))
      );
      const nextWantToTry = wantToTry.filter(
        (recipe) => !(recipe.isMyRecipe && String(recipe.id) === String(currentRecipeId))
      );

      setSavedRecipes(nextSavedRecipes);
      setWantToTry(nextWantToTry);

      setMyRecipes((prev) => {
        const nextRecipes = prev.filter((item) => (item.recipeId || item.id) !== currentRecipeId);
        writeCache({
          myRecipes: nextRecipes,
          savedRecipes: nextSavedRecipes,
          wantToTry: nextWantToTry,
          folders: folders.map((folder) => ({
            ...folder,
            resolvedRecipes: folder.resolvedRecipes.filter(
              (folderRecipe) => !(folderRecipe.isMyRecipe && folderRecipe.recipeId === currentRecipeId)
            ),
          })),
        });

        setFolders((prevFolders) =>
          prevFolders.map((folder) => ({
            ...folder,
            resolvedRecipes: folder.resolvedRecipes.filter(
              (folderRecipe) => !(folderRecipe.isMyRecipe && folderRecipe.recipeId === currentRecipeId)
            ),
          }))
        );

        return nextRecipes;
      });
      setIsDeleteOpen(false);
      setRecipePendingDelete(null);
    } catch (error) {
      console.error('Error deleting recipe:', error);
      alert('Could not delete recipe. Please try again.');
    } finally {
      setDeletingRecipeId(null);
    }
  };

  const openFolderEditModal = (folder: FolderWithResolvedRecipes) => {
    setFolderPendingAction(folder);
    setFolderNameInput(folder.name);
    setIsFolderEditOpen(true);
  };

  const closeFolderEditModal = () => {
    if (isSavingFolderEdit) return;
    setIsFolderEditOpen(false);
    setFolderPendingAction(null);
    setFolderNameInput('');
  };

  const handleConfirmFolderEdit = async () => {
    if (!folderPendingAction?.id) return;

    const nextName = folderNameInput.trim();
    if (!nextName || nextName === folderPendingAction.name) {
      closeFolderEditModal();
      return;
    }

    setIsSavingFolderEdit(true);
    try {
      await updateUserFolderName(folderPendingAction.id, nextName);
      setFolders((prev) => {
        const nextFolders = prev.map((item) =>
          item.id === folderPendingAction.id ? { ...item, name: nextName } : item
        );
        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });
        return nextFolders;
      });
      setIsFolderEditOpen(false);
      setFolderPendingAction(null);
      setFolderNameInput('');
    } catch (error) {
      console.error('Error renaming folder:', error);
      alert('Could not rename folder. Please try again.');
    } finally {
      setIsSavingFolderEdit(false);
    }
  };

  const openFolderDeleteModal = (folder: FolderWithResolvedRecipes) => {
    setFolderPendingAction(folder);
    setIsFolderDeleteOpen(true);
  };

  const closeFolderDeleteModal = () => {
    if (isDeletingFolder) return;
    setIsFolderDeleteOpen(false);
    setFolderPendingAction(null);
  };

  const handleConfirmFolderDelete = async () => {
    if (!folderPendingAction?.id) return;

    setIsDeletingFolder(true);
    try {
      // Deleting a parent cascades to its subfolders, so drop every returned id at once.
      const deletedIds = new Set<string>(await deleteUserFolder(folderPendingAction.id));
      setFolders((prev) => {
        const nextFolders = prev.filter((item) => !item.id || !deletedIds.has(item.id));
        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });
        return nextFolders;
      });
      const deletedFolderKeys = new Set(
        folders
          .filter((item) => item.id && deletedIds.has(item.id))
          .map((item) => `folder:${item.id || item.name}`)
      );
      setSelectedFilterKeys((prev) => {
        const next = new Set(Array.from(prev).filter((key) => !deletedFolderKeys.has(key)));
        return next.size === prev.size ? prev : next;
      });
      setIsFolderDeleteOpen(false);
      setFolderPendingAction(null);
    } catch (error) {
      console.error('Error deleting folder:', error);
      alert('Could not delete folder. Please try again.');
    } finally {
      setIsDeletingFolder(false);
    }
  };

  // Pass a parent id to create a subfolder under it; omit it for a top-level folder.
  const openCreateFolderModal = (parentId?: string) => {
    setCreateFolderParentId(parentId || null);
    setIsCreateFolderOpen(true);
  };

  const closeCreateFolderModal = () => {
    if (isCreatingFolder) return;
    setIsCreateFolderOpen(false);
    setCreateFolderParentId(null);
    setNewFolderName('');
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;

    setIsCreatingFolder(true);
    try {
      const createdFolder = await createUserFolder(name, createFolderParentId || undefined);
      const nextFolder: FolderWithResolvedRecipes = {
        id: createdFolder.id,
        name: createdFolder.name,
        userId: createdFolder.userId,
        recipes: [],
        resolvedRecipes: [],
        order: createdFolder.order,
        parentId: createdFolder.parentId,
      };

      setFolders((prev) => {
        const nextFolders = [...prev, nextFolder];
        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });
        return nextFolders;
      });

      setIsCreateFolderOpen(false);
      setCreateFolderParentId(null);
      setNewFolderName('');
    } catch (error) {
      console.error('Error creating folder:', error);
      alert('Could not create folder. Please try again.');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const openRecipeFolderModal = (recipeId: string) => {
    setFolderTargetRecipeId(recipeId);
    setIsRecipeFolderModalOpen(true);
  };

  const closeRecipeFolderModal = () => {
    if (savingRecipeFolderId) return;
    setIsRecipeFolderModalOpen(false);
    setFolderTargetRecipeId('');
  };

  const handleSaveMyRecipeToFolder = async (folderId?: string) => {
    if (!folderId || !folderTargetRecipeId) return;

    setSavingRecipeFolderId(folderId);
    try {
      const result = await addRecipeToFolder(folderId, { recipeId: folderTargetRecipeId, isMyRecipe: true });

      if (result?.alreadyExists) {
        alert('Recipe is already in this folder.');
        return;
      }

      const recipeToAdd = myRecipes.find(
        (recipe) => recipe.recipeId === folderTargetRecipeId || recipe.id === folderTargetRecipeId
      );

      if (recipeToAdd) {
        setFolders((prev) => {
          const nextFolders = prev.map((folder) => {
            if (folder.id !== folderId) return folder;
            return {
              ...folder,
              recipes: [...folder.recipes, { recipeId: folderTargetRecipeId, isMyRecipe: true }],
              resolvedRecipes: [
                ...folder.resolvedRecipes,
                {
                  recipeId: folderTargetRecipeId,
                  title: recipeToAdd.name,
                  image: recipeToAdd.imageUrl || '',
                  isMyRecipe: true,
                },
              ],
            };
          });

          writeCache({
            myRecipes,
            savedRecipes,
            wantToTry,
            folders: nextFolders,
          });

          return nextFolders;
        });
      }

      setIsRecipeFolderModalOpen(false);
      setFolderTargetRecipeId('');
    } catch (error) {
      console.error('Error saving recipe to folder:', error);
      alert('Could not save recipe to folder. Please try again.');
    } finally {
      setSavingRecipeFolderId(null);
    }
  };

  const handleRemoveFolderRecipe = async (folder: FolderWithResolvedRecipes, recipe: ResolvedFolderRecipe) => {
    if (!folder.id) return;

    const itemKey = `${folder.id}:${recipe.recipeId}:${recipe.isMyRecipe ? 'mine' : 'ext'}`;
    setRemovingFolderRecipeKey(itemKey);
    try {
      await removeRecipeFromFolder(folder.id, { recipeId: recipe.recipeId, isMyRecipe: recipe.isMyRecipe });

      setFolders((prev) => {
        const nextFolders = prev.map((item) => {
          if (item.id !== folder.id) return item;

          return {
            ...item,
            recipes: item.recipes.filter(
              (folderRecipeRef) =>
                !(folderRecipeRef.recipeId === recipe.recipeId && folderRecipeRef.isMyRecipe === recipe.isMyRecipe)
            ),
            resolvedRecipes: item.resolvedRecipes.filter(
              (folderRecipe) =>
                !(folderRecipe.recipeId === recipe.recipeId && folderRecipe.isMyRecipe === recipe.isMyRecipe)
            ),
          };
        });

        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });

        return nextFolders;
      });
    } catch (error) {
      console.error('Error removing recipe from folder:', error);
      alert('Could not remove recipe from folder. Please try again.');
    } finally {
      setRemovingFolderRecipeKey(null);
    }
  };

  // Derived, not stored: the fetch runs once on mount and `user` can still be null then,
  // which would resolve every rating as a family member's instead of your own.
  const ratings = useMemo(() => buildUserRatingMap(userRecipeDocs, user?.uid), [userRecipeDocs, user?.uid]);

  const getUserRating = (recipeId: string | number, isMyRecipe?: boolean) =>
    ratings[userRatingKey(recipeId, isMyRecipe)];

  return {
    savedRecipes,
    wantToTry,
    myRecipes,
    folders,
    getUserRating,
    loading,
    deletingRecipeId,
    isDeleteOpen,
    recipePendingDelete,
    isFolderEditOpen,
    isFolderDeleteOpen,
    folderPendingAction,
    folderNameInput,
    isSavingFolderEdit,
    isDeletingFolder,
    isCreateFolderOpen,
    newFolderName,
    isCreatingFolder,
    isRecipeFolderModalOpen,
    folderTargetRecipeId,
    savingRecipeFolderId,
    removingFolderRecipeKey,
    selectedFilterKeys,
    combinedFilterResults,
    allSavedResults,
    folderSearch,
    recipeSearch,
    setRecipeSearch,
    folderSort,
    visibleFolders,
    singleSelectionKey,
    activeFolder,
    activeTopFolder,
    activeSubfolders,
    createFolderParentName,
    subfolderCountForPendingDelete,
    setFolderSearch,
    setFolderSort,
    toggleFilterKey,
    openCreateFolderModal,
    openDeleteModal,
    closeDeleteModal,
    handleConfirmDelete,
    openFolderEditModal,
    closeFolderEditModal,
    setFolderNameInput,
    handleConfirmFolderEdit,
    openFolderDeleteModal,
    closeFolderDeleteModal,
    handleConfirmFolderDelete,
    closeCreateFolderModal,
    setNewFolderName,
    handleCreateFolder,
    openRecipeFolderModal,
    closeRecipeFolderModal,
    toggleMyRecipeSavedStatus,
    handleFavoriteToggled,
    handleWantToTryToggled,
    handleSaveMyRecipeToFolder,
    handleRemoveFolderRecipe,
    reorderFolders,
    reorderMyRecipesList,
    reorderFavoritesList,
    reorderWantToTryList,
    reorderActiveFolderRecipes,
  };
}