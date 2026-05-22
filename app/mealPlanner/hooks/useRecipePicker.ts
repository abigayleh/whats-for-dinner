import { useEffect, useState } from 'react';
import type { CustomRecipe } from '../../savedRecipes/types';
import type { ActiveMealCell, FolderPickerGroup, Meal, PickerRecipeOption, PickerTab } from '../components/types';
import type { UseRecipePickerProps, UserFolder, UserRecipeRecord } from './types';
import { getSpoonacularRecipesByIds } from '../../utils/spoonacularRecipeCache';

export function useRecipePicker({
  apiKey,
  currentUserId,
  getFamilyUserIdsForCurrentUser,
  getUserRecipes,
  getMyRecipes,
  getUserFolders,
}: UseRecipePickerProps) {
  const [calendarMeals, setCalendarMeals] = useState<Record<string, Meal>>({});
  const [recipePickerOpen, setRecipePickerOpen] = useState(false);
  const [recipePickerLoading, setRecipePickerLoading] = useState(false);
  const [recipePickerTab, setRecipePickerTab] = useState<PickerTab>('myRecipes');
  const [activeMealCell, setActiveMealCell] = useState<ActiveMealCell | null>(null);
  const [myRecipeOptions, setMyRecipeOptions] = useState<PickerRecipeOption[]>([]);
  const [favoriteOptions, setFavoriteOptions] = useState<PickerRecipeOption[]>([]);
  const [wantToTryOptions, setWantToTryOptions] = useState<PickerRecipeOption[]>([]);
  const [folderGroups, setFolderGroups] = useState<FolderPickerGroup[]>([]);
  const [servingsModalOpen, setServingsModalOpen] = useState(false);
  const [pendingRecipeSelection, setPendingRecipeSelection] = useState<PickerRecipeOption | null>(null);
  const [pendingServings, setPendingServings] = useState(2);

  const hydrateCalendarMealPlans = async () => {
    if (!currentUserId) {
      setCalendarMeals({});
      return;
    }

    try {
      const familyUserIds = await getFamilyUserIdsForCurrentUser();
      const normalizedFamilyUserIds = Array.from(new Set(
        (Array.isArray(familyUserIds) ? familyUserIds : [])
          .map((id) => String(id || '').trim())
          .filter((id) => id.length > 0)
      ));

      if (normalizedFamilyUserIds.length === 0) {
        setCalendarMeals({});
        return;
      }

      const params = new URLSearchParams({ userIds: normalizedFamilyUserIds.join(',') });
      const mealPlansResponse = await fetch(`/mealPlans?${params.toString()}`);
      if (!mealPlansResponse.ok) {
        throw new Error('Failed to load meal plans.');
      }

      const mealPlansPayload = await mealPlansResponse.json();
      const mealPlans = Array.isArray(mealPlansPayload?.plans) ? mealPlansPayload.plans : [];

      const spoonacularIds = Array.from(new Set(
        mealPlans
          .filter((plan) => !plan?.isMyRecipe)
          .map((plan) => String(plan?.recipeId || '').trim())
          .filter((id) => id.length > 0)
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
      mealPlans.forEach((plan) => {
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
            img: customRecipe.imageUrl || '/loading.gif',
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
          img: spoonacularRecipe.image || '/loading.gif',
          isMyRecipe: false,
          mealPlanId: String(plan?.id || ''),
        };
      });

      setCalendarMeals(nextCalendarMeals);
    } catch (error) {
      console.error('Error hydrating calendar meal plans:', error);
      setCalendarMeals({});
    }
  };

  useEffect(() => {
    hydrateCalendarMealPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  const loadRecipePickerData = async () => {
    setRecipePickerLoading(true);
    try {
      const [userRecipeData, myRecipeData, userFolderData] = await Promise.all([
        getUserRecipes(),
        getMyRecipes(),
        getUserFolders(),
      ]);

      const safeUserRecipes = (Array.isArray(userRecipeData) ? userRecipeData : []) as UserRecipeRecord[];
      const safeMyRecipes = (Array.isArray(myRecipeData) ? myRecipeData : []) as CustomRecipe[];
      const safeFolders = (Array.isArray(userFolderData) ? userFolderData : []) as UserFolder[];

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

      const spoonacularMap = await getSpoonacularRecipesByIds<{ id: string; title: string; image: string }>(
        allSpoonacularIds,
        apiKey
      );

      const customRecipeMap = new Map<string, CustomRecipe>();
      safeMyRecipes.forEach((recipe) => {
        if (recipe.recipeId) customRecipeMap.set(String(recipe.recipeId), recipe);
        if (recipe.id) customRecipeMap.set(String(recipe.id), recipe);
      });

      const mappedMyRecipes: PickerRecipeOption[] = safeMyRecipes
        .map((recipe) => ({
          id: String(recipe.recipeId || recipe.id || ''),
          title: recipe.name,
          image: recipe.imageUrl || '/loading.gif',
          isMyRecipe: true,
        }))
        .filter((recipe) => Boolean(recipe.id) && Boolean(recipe.title));

      const mapSpoonacularIdsToOptions = (ids: string[]): PickerRecipeOption[] => (
        ids
          .map((id) => {
            const recipe = spoonacularMap.get(String(id));
            if (!recipe) return null;
            return {
              id: String(recipe.id),
              title: recipe.title,
              image: recipe.image || '/loading.gif',
              isMyRecipe: false,
            };
          })
          .filter((recipe): recipe is PickerRecipeOption => recipe !== null)
      );

      const mappedFolders: FolderPickerGroup[] = safeFolders.map((folder) => {
        const folderRecipes = (Array.isArray(folder.recipes) ? folder.recipes : [])
          .map((recipeRef) => {
            if (recipeRef.isMyRecipe) {
              const customRecipe = customRecipeMap.get(String(recipeRef.recipeId));
              if (!customRecipe) return null;
              return {
                id: String(customRecipe.recipeId || customRecipe.id || ''),
                title: customRecipe.name,
                image: customRecipe.imageUrl || '/loading.gif',
                isMyRecipe: true,
              };
            }

            const spoonacularRecipe = spoonacularMap.get(String(recipeRef.recipeId));
            if (!spoonacularRecipe) return null;
            return {
              id: String(spoonacularRecipe.id),
              title: spoonacularRecipe.title,
              image: spoonacularRecipe.image || '/loading.gif',
              isMyRecipe: false,
            };
          })
          .filter((recipe): recipe is PickerRecipeOption => recipe !== null);

        return {
          id: String(folder.id || folder.name),
          name: folder.name,
          recipes: folderRecipes,
        };
      });

      setMyRecipeOptions(mappedMyRecipes);
      setFavoriteOptions(mapSpoonacularIdsToOptions(favoriteIds));
      setWantToTryOptions(mapSpoonacularIdsToOptions(wantToTryIds));
      setFolderGroups(mappedFolders);
    } catch (error) {
      console.error('Error loading recipe picker data:', error);
      setMyRecipeOptions([]);
      setFavoriteOptions([]);
      setWantToTryOptions([]);
      setFolderGroups([]);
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
    setRecipePickerTab('myRecipes');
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

  const handleSelectRecipeForCell = async (recipe: PickerRecipeOption) => {
    setPendingRecipeSelection(recipe);
    setPendingServings(2);
    setServingsModalOpen(true);
  };

  const confirmRecipeSelectionForCell = async () => {
    const recipe = pendingRecipeSelection;
    if (!activeMealCell) return;
    if (!recipe) return;

    const selectedIsMyRecipe =
      typeof recipe.isMyRecipe === 'boolean'
        ? recipe.isMyRecipe
        : myRecipeOptions.some((option) => String(option.id) === String(recipe.id));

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
        img: recipe.image || '/loading.gif',
        isMyRecipe: selectedIsMyRecipe,
      },
    }));

    if (currentUserId) {
      const normalizedMealType = activeMealCell.mealType.toLowerCase() === 'snacks'
        ? 'snack'
        : activeMealCell.mealType.toLowerCase();

      try {
        const response = await fetch('/mealPlans', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: currentUserId,
            recipeId: recipe.id,
            isMyRecipe: selectedIsMyRecipe,
            servings: normalizedServings,
            date: activeMealCell.dateKey,
            type: normalizedMealType,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to save meal plan selection.');
        }

        await hydrateCalendarMealPlans();
      } catch (error) {
        console.error('Error saving meal plan selection:', error);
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
      const response = await fetch(`/mealPlans?id=${encodeURIComponent(mealPlanId)}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete meal plan.');
      }

      await hydrateCalendarMealPlans();
    } catch (error) {
      console.error('Error deleting meal plan:', error);
    }
  };

  return {
    calendarMeals,
    recipePickerOpen,
    recipePickerLoading,
    recipePickerTab,
    activeMealCell,
    myRecipeOptions,
    favoriteOptions,
    wantToTryOptions,
    folderGroups,
    servingsModalOpen,
    pendingRecipeSelection,
    pendingServings,
    setPendingServings,
    setRecipePickerTab,
    openRecipePicker,
    closeRecipePicker,
    handleSelectRecipeForCell,
    confirmRecipeSelectionForCell,
    cancelRecipeSelectionForCell,
    handleDeleteMealPlanForCell,
  };
}
