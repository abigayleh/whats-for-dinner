import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CustomRecipe,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
  UserFolder,
} from '../../savedRecipes/types';
import type { ActiveMealCell, Meal } from '../components/types';
import type { UseRecipePickerProps, UserRecipeRecord } from './types';
import type { RecipeBrowserSelection, RecipeBrowserViewModel } from '../../components/recipeBrowser/types';
import { authedFetch } from '../../utils/authedFetch';
import { getSpoonacularRecipesByIds } from '../../utils/spoonacularRecipeCache';
import {
  getSpoonacularIngredientNames,
  type SpoonacularRecipeWithIngredients,
} from '../../components/recipeFolders/spoonacularIngredients';
import { ALL_KEY, useRecipeBrowser } from '../../components/recipeBrowser/useRecipeBrowser';
import { captureError } from '../../lib/captureError';

type SpoonacularPickerRecipe = Recipe & SpoonacularRecipeWithIngredients;

type MealPlanPayload = {
  id?: string;
  recipeId?: string;
  isMyRecipe?: boolean;
  date?: string;
  type?: string;
};

export function useRecipePicker({
  apiKey,
  currentUserId,
  getFamilyUserIdsForCurrentUser,
  getUserRecipes,
  getMyRecipes,
  getUserFolders,
}: UseRecipePickerProps) {
  const queryClient = useQueryClient();
  const [calendarMeals, setCalendarMeals] = useState<Record<string, Meal>>({});
  const [recipePickerOpen, setRecipePickerOpen] = useState(false);
  const [recipePickerLoading, setRecipePickerLoading] = useState(false);
  const [activeMealCell, setActiveMealCell] = useState<ActiveMealCell | null>(null);
  // Canonical shapes so the shared RecipeBrowser renders the picker exactly like Saved Recipes.
  const [pickerMyRecipes, setPickerMyRecipes] = useState<CustomRecipe[]>([]);
  const [pickerFavorites, setPickerFavorites] = useState<Recipe[]>([]);
  const [pickerWantToTry, setPickerWantToTry] = useState<Recipe[]>([]);
  const [pickerFolders, setPickerFolders] = useState<FolderWithResolvedRecipes[]>([]);
  const [servingsModalOpen, setServingsModalOpen] = useState(false);
  const [pendingRecipeSelection, setPendingRecipeSelection] = useState<RecipeBrowserSelection | null>(null);
  const [pendingServings, setPendingServings] = useState(2);

  const browser = useRecipeBrowser({
    myRecipes: pickerMyRecipes,
    savedRecipes: pickerFavorites,
    wantToTry: pickerWantToTry,
    folders: pickerFolders,
    // No persistence — the picker always opens on All Recipes (reset in openRecipePicker).
  });

  const mealPlansQuery = useQuery({
    queryKey: ['mealPlans', { currentUserId }],
    enabled: Boolean(currentUserId),
    queryFn: async () => {
      if (!currentUserId) return [] as MealPlanPayload[];

      const familyUserIds = await getFamilyUserIdsForCurrentUser();
      const normalizedFamilyUserIds = Array.from(new Set(
        [currentUserId, ...(Array.isArray(familyUserIds) ? familyUserIds : [])]
          .map((id) => String(id || '').trim())
          .filter((id) => id.length > 0)
      ));

      if (normalizedFamilyUserIds.length === 0) {
        return [] as MealPlanPayload[];
      }

      const params = new URLSearchParams({ userIds: normalizedFamilyUserIds.join(',') });
      const mealPlansResponse = await authedFetch(`/api/mealPlans?${params.toString()}`);
      if (!mealPlansResponse.ok) {
        throw new Error('Failed to load meal plans.');
      }

      const mealPlansPayload = await mealPlansResponse.json();
      return (Array.isArray(mealPlansPayload?.plans) ? mealPlansPayload.plans : []) as MealPlanPayload[];
    },
    staleTime: 30 * 1000,
  });

  const saveMealPlanMutation = useMutation({
    mutationFn: async (payload: {
      recipeId: string;
      isMyRecipe: boolean;
      servings: number;
      date: string;
      type: string;
    }) => {
      if (!currentUserId) {
        throw new Error('User not authenticated');
      }

      const response = await authedFetch('/api/mealPlans', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error('Failed to save meal plan selection.');
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mealPlans'] });
    },
  });

  const deleteMealPlanMutation = useMutation({
    mutationFn: async (mealPlanId: string) => {
      const response = await authedFetch(`/api/mealPlans?id=${encodeURIComponent(mealPlanId)}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete meal plan.');
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mealPlans'] });
    },
  });

  const hydrateCalendarMealPlans = async () => {
    if (!currentUserId) {
      setCalendarMeals({});
      return;
    }

    try {
      const mealPlans = mealPlansQuery.data || [];

      const spoonacularIds = Array.from(new Set(
        mealPlans
            .filter((plan: MealPlanPayload) => !plan?.isMyRecipe)
            .map((plan: MealPlanPayload) => String(plan?.recipeId || '').trim())
            .filter((id: string) => id.length > 0)
      ));

      const customRecipeData = (await getMyRecipes()) as CustomRecipe[] | unknown;
      const safeCustomRecipes = Array.isArray(customRecipeData) ? (customRecipeData as CustomRecipe[]) : [];
      const customRecipeMap = new Map<string, CustomRecipe>();
      safeCustomRecipes.forEach((recipe) => {
        const primaryId = String(recipe.recipeId || recipe.id || '').trim();
        if (primaryId.length > 0) {
          customRecipeMap.set(primaryId, recipe);
        }
      });

      const spoonacularMap = await getSpoonacularRecipesByIds<{ id: string; title: string; image: string }>(
        spoonacularIds,
        apiKey
      );

      const nextCalendarMeals: Record<string, Meal> = {};
      mealPlans.forEach((plan: MealPlanPayload) => {
        const recipeId = String(plan?.recipeId || '').trim();
        const date = String(plan?.date || '').trim();
        const rawType = String(plan?.type || '').trim().toLowerCase();
        const keyType = rawType === 'snack' ? 'snacks' : rawType;

        if (!recipeId || !date || !keyType) {
          return;
        }

        if (plan?.isMyRecipe) {
          const customRecipe = customRecipeMap.get(recipeId);
          if (!customRecipe) return;

          nextCalendarMeals[`${date}:${keyType}`] = {
            id: recipeId,
            title: customRecipe.name,
            type: keyType,
            img: customRecipe.imageUrl || '',
            isMyRecipe: true,
            mealPlanId: String(plan?.id || ''),
          };
          return;
        }

        const spoonacularRecipe = spoonacularMap.get(recipeId);
        if (!spoonacularRecipe) return;

        nextCalendarMeals[`${date}:${keyType}`] = {
          id: String(spoonacularRecipe.id),
          title: spoonacularRecipe.title,
          type: keyType,
          img: spoonacularRecipe.image || '',
          isMyRecipe: false,
          mealPlanId: String(plan?.id || ''),
        };
      });

      setCalendarMeals(nextCalendarMeals);
    } catch (error) {
      console.error('Error hydrating calendar meal plans:', error);
      captureError(error, { op: 'hydrateCalendarMealPlans' });
      setCalendarMeals({});
    }
  };

  useEffect(() => {
    hydrateCalendarMealPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId, mealPlansQuery.data]);

  const loadRecipePickerData = async () => {
    setRecipePickerLoading(true);
    try {
      const data = await queryClient.fetchQuery({
        queryKey: ['recipePickerData', { currentUserId }],
        queryFn: async () => {
          const [userRecipeData, myRecipeData, userFolderData] = await Promise.all([
            getUserRecipes(),
            getMyRecipes(),
            getUserFolders(),
          ]);

          const safeUserRecipes = (Array.isArray(userRecipeData) ? userRecipeData : []) as UserRecipeRecord[];
          const safeMyRecipes = (Array.isArray(myRecipeData) ? myRecipeData : []) as CustomRecipe[];
          const safeFolders = (Array.isArray(userFolderData) ? userFolderData : []) as UserFolder[];

          // Favorites/Want to Try tabs resolve Spoonacular saves only (as before); folder recipes
          // resolve both custom and Spoonacular refs so folders match Saved Recipes exactly.
          const favoriteIds = Array.from(new Set(
            safeUserRecipes
              .filter((recipe) => recipe.favorite)
              .map((recipe) => String(recipe.recipeId))
              .filter(Boolean)
          ));
          const wantToTryIds = Array.from(new Set(
            safeUserRecipes
              .filter((recipe) => recipe.wantToTry)
              .map((recipe) => String(recipe.recipeId))
              .filter(Boolean)
          ));

          const folderSpoonacularIds = safeFolders.flatMap((folder) =>
            (Array.isArray(folder.recipes) ? folder.recipes : [])
              .filter((recipeRef) => !recipeRef.isMyRecipe)
              .map((recipeRef) => String(recipeRef.recipeId))
          );

          const allSpoonacularIds = Array.from(new Set([
            ...favoriteIds,
            ...wantToTryIds,
            ...folderSpoonacularIds,
          ]));

          const spoonacularMap = await getSpoonacularRecipesByIds<SpoonacularPickerRecipe>(
            allSpoonacularIds,
            apiKey
          );

          const customRecipeMap = new Map<string, CustomRecipe>();
          safeMyRecipes.forEach((recipe) => {
            if (recipe.recipeId) customRecipeMap.set(String(recipe.recipeId), recipe);
            if (recipe.id) customRecipeMap.set(String(recipe.id), recipe);
          });

          const sortedMyRecipes = [...safeMyRecipes].sort(
            (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity)
          );

          // Keep the stored id (not the Spoonacular response's own id) so a later meal-plan
          // save targets the same recipe — see the stored-id rule in CLAUDE.md.
          const mapSpoonacularIdsToRecipes = (ids: string[]): Recipe[] =>
            ids
              .map((id) => {
                const recipe = spoonacularMap.get(String(id));
                if (!recipe) return null;
                return {
                  id: String(id),
                  title: recipe.title,
                  image: recipe.image || '',
                  isMyRecipe: false,
                  ingredients: getSpoonacularIngredientNames(recipe),
                  spoonacularScore: recipe.spoonacularScore,
                  readyInMinutes: recipe.readyInMinutes,
                } as Recipe;
              })
              .filter((recipe): recipe is Recipe => recipe !== null);

          const mappedFolders: FolderWithResolvedRecipes[] = safeFolders.map((folder) => {
            const folderRecipeRefs = Array.isArray(folder.recipes) ? folder.recipes : [];
            const resolvedRecipes: ResolvedFolderRecipe[] = folderRecipeRefs
              .map((recipeRef) => {
                if (recipeRef.isMyRecipe) {
                  const customRecipe = customRecipeMap.get(String(recipeRef.recipeId));
                  if (!customRecipe) return null;
                  return {
                    recipeId: recipeRef.recipeId,
                    title: customRecipe.name,
                    image: customRecipe.imageUrl || '',
                    isMyRecipe: true,
                    ingredients: (customRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
                    readyInMinutes: customRecipe.cookTime ?? 0,
                  } as ResolvedFolderRecipe;
                }

                const spoonacularRecipe = spoonacularMap.get(String(recipeRef.recipeId));
                if (!spoonacularRecipe) return null;
                return {
                  recipeId: String(recipeRef.recipeId),
                  title: spoonacularRecipe.title,
                  image: spoonacularRecipe.image || '',
                  isMyRecipe: false,
                  ingredients: getSpoonacularIngredientNames(spoonacularRecipe),
                  spoonacularScore: spoonacularRecipe.spoonacularScore,
                  readyInMinutes: spoonacularRecipe.readyInMinutes,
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

          mappedFolders.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

          return {
            myRecipes: sortedMyRecipes,
            favorites: mapSpoonacularIdsToRecipes(favoriteIds),
            wantToTry: mapSpoonacularIdsToRecipes(wantToTryIds),
            folders: mappedFolders,
          };
        },
        staleTime: 60 * 1000,
      });

      setPickerMyRecipes(data.myRecipes);
      setPickerFavorites(data.favorites);
      setPickerWantToTry(data.wantToTry);
      setPickerFolders(data.folders);
    } catch (error) {
      console.error('Error loading recipe picker data:', error);
      captureError(error, { op: 'loadRecipePickerData' });
      setPickerMyRecipes([]);
      setPickerFavorites([]);
      setPickerWantToTry([]);
      setPickerFolders([]);
    } finally {
      setRecipePickerLoading(false);
    }
  };

  const openRecipePicker = async (date: Date, dayIndex: number, selectedMealType: string) => {
    const dateKey = date.toISOString().slice(0, 10);
    setActiveMealCell({
      dateKey,
      dayIndex,
      mealType: selectedMealType,
    });
    // Every open starts fresh: All Recipes, no search.
    browser.setSelectedFilterKeys(new Set([ALL_KEY]));
    browser.setRecipeSearch('');
    browser.setFolderSearch('');
    setServingsModalOpen(false);
    setPendingRecipeSelection(null);
    setPendingServings(2);
    setRecipePickerOpen(true);
    await loadRecipePickerData();
  };

  const closeRecipePicker = () => {
    setServingsModalOpen(false);
    setPendingRecipeSelection(null);
    setPendingServings(2);
    setRecipePickerOpen(false);
    setActiveMealCell(null);
  };

  const handleSelectRecipeForCell = async (recipe: RecipeBrowserSelection) => {
    setPendingRecipeSelection(recipe);
    setPendingServings(2);
    setServingsModalOpen(true);
  };

  const confirmRecipeSelectionForCell = async () => {
    const recipe = pendingRecipeSelection;
    if (!activeMealCell) return;
    if (!recipe) return;

    const selectedIsMyRecipe = recipe.isMyRecipe;

    const normalizedServings = Number.isFinite(pendingServings)
      ? Math.max(1, Math.floor(pendingServings))
      : 2;

    const mealKey = `${activeMealCell.dateKey}:${activeMealCell.mealType.toLowerCase()}`;
    setCalendarMeals((prev) => ({
      ...prev,
      [mealKey]: {
        id: recipe.id,
        title: recipe.title,
        type: activeMealCell.mealType,
        img: recipe.image || '',
        isMyRecipe: selectedIsMyRecipe,
      },
    }));

    if (currentUserId) {
      const normalizedMealType = activeMealCell.mealType.toLowerCase() === 'snacks'
        ? 'snack'
        : activeMealCell.mealType.toLowerCase();

      try {
        await saveMealPlanMutation.mutateAsync({
          recipeId: recipe.id,
          isMyRecipe: selectedIsMyRecipe,
          servings: normalizedServings,
          date: activeMealCell.dateKey,
          type: normalizedMealType,
        });
      } catch (error) {
        console.error('Error saving meal plan selection:', error);
        captureError(error, { op: 'confirmRecipeSelectionForCell' });
      }
    }

    setServingsModalOpen(false);
    setPendingRecipeSelection(null);
    setPendingServings(2);
    setRecipePickerOpen(false);
    setActiveMealCell(null);
  };

  const cancelRecipeSelectionForCell = () => {
    setServingsModalOpen(false);
    setPendingRecipeSelection(null);
    setPendingServings(2);
  };

  const handleDeleteMealPlanForCell = async (dateKey: string, mealType: string) => {
    const normalizedType = mealType.toLowerCase();
    const key = `${dateKey}:${normalizedType}`;
    const meal = calendarMeals[key];
    const mealPlanId = String(meal?.mealPlanId || '').trim();

    if (!mealPlanId) {
      return;
    }

    try {
      await deleteMealPlanMutation.mutateAsync(mealPlanId);
    } catch (error) {
      console.error('Error deleting meal plan:', error);
      captureError(error, { op: 'handleDeleteMealPlanForCell' });
    }
  };

  // The browsing view-model the shared RecipeBrowser components consume. Page-specific handlers
  // (folder CRUD, reorder, save actions) are intentionally omitted — the picker turns them off.
  const recipeBrowserViewModel: RecipeBrowserViewModel = {
    loading: recipePickerLoading,
    myRecipes: pickerMyRecipes,
    savedRecipes: pickerFavorites,
    wantToTry: pickerWantToTry,
    folders: pickerFolders,
    folderSearch: browser.folderSearch,
    recipeSearch: browser.recipeSearch,
    folderSort: browser.folderSort,
    recipeSort: browser.recipeSort,
    setFolderSearch: browser.setFolderSearch,
    setRecipeSearch: browser.setRecipeSearch,
    setFolderSort: browser.setFolderSort,
    setRecipeSort: browser.setRecipeSort,
    selectedFilterKeys: browser.selectedFilterKeys,
    toggleFilterKey: browser.toggleFilterKey,
    singleSelectionKey: browser.singleSelectionKey,
    visibleFolders: browser.visibleFolders,
    activeFolder: browser.activeFolder,
    activeTopFolder: browser.activeTopFolder,
    activeSubfolders: browser.activeSubfolders,
    combinedFilterResults: browser.combinedFilterResults,
    allSavedResults: browser.allSavedResults,
  };

  return {
    calendarMeals,
    recipePickerOpen,
    recipePickerLoading,
    activeMealCell,
    recipeBrowserViewModel,
    servingsModalOpen,
    pendingRecipeSelection,
    pendingServings,
    setPendingServings,
    openRecipePicker,
    closeRecipePicker,
    handleSelectRecipeForCell,
    confirmRecipeSelectionForCell,
    cancelRecipeSelectionForCell,
    handleDeleteMealPlanForCell,
  };
}
