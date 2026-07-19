import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authedFetch } from '../../utils/authedFetch';
import { getSpoonacularRecipesByIds } from '../../utils/spoonacularRecipeCache';
import type { CustomRecipe, CustomRecipeIngredient } from '../../savedRecipes/types';
import type {
  AggregatedIngredient,
  MealPlanRecord,
  SpoonacularRecipe,
  UseMealPlanGeneratorParams,
  UseMealPlanGeneratorResult,
} from '../types';

const CALENDAR_DAYS_PER_WEEK = 7;

const normalizeIngredientName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
const normalizeUnit = (unit: string) => unit.trim().toLowerCase().replace(/\s+/g, ' ');

const formatQuantity = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};

const getStartOfWeek = (date: Date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  return start;
};

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const addMonths = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + amount);
  return next;
};

const formatWeekRange = (start: Date, end: Date) => {
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const yearFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric' });
  const startMonth = monthFmt.format(start);
  const endMonth = monthFmt.format(end);
  const startYear = yearFmt.format(start);
  const endYear = yearFmt.format(end);

  if (startMonth === endMonth && startYear === endYear) {
    return `${startMonth} ${start.getDate()} - ${end.getDate()}, ${startYear}`;
  }

  if (startYear === endYear) {
    return `${startMonth} ${start.getDate()} - ${endMonth} ${end.getDate()}, ${startYear}`;
  }

  return `${startMonth} ${start.getDate()}, ${startYear} - ${endMonth} ${end.getDate()}, ${endYear}`;
};

const getDateKey = (value: Date) => value.toISOString().slice(0, 10);

const toDateAtMidday = (dateKey: string) => {
  const date = new Date(`${dateKey}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export function useMealPlanGenerator({
  userId,
  items,
  setItems,
  syncCheckedItems,
  getFamilyUserIdsForCurrentUser,
  getMyRecipes,
}: UseMealPlanGeneratorParams): UseMealPlanGeneratorResult {
  const queryClient = useQueryClient();
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [isLoadingMealPlans, setIsLoadingMealPlans] = useState(false);
  const [isGeneratingFromMealPlan, setIsGeneratingFromMealPlan] = useState(false);
  const [mealPlanError, setMealPlanError] = useState('');
  const [mealPlans, setMealPlans] = useState<MealPlanRecord[]>([]);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [rangeSelectionAnchor, setRangeSelectionAnchor] = useState('');
  const [currentWeekStart, setCurrentWeekStart] = useState(() => getStartOfWeek(new Date()));

  const mealPlansByDateType = useMemo(() => {
    const grouped = new Map<string, MealPlanRecord>();
    mealPlans.forEach((plan) => {
      const key = String(plan.date || '').trim();
      if (!key) return;
      const normalizedType = String(plan.type || '').trim().toLowerCase();
      const typeKey = normalizedType === 'snack' ? 'snacks' : normalizedType;
      const mealKey = `${key}:${typeKey}`;
      if (!grouped.has(mealKey)) grouped.set(mealKey, plan);
    });
    return grouped;
  }, [mealPlans]);

  const weekDates = useMemo(
    () => Array.from({ length: CALENDAR_DAYS_PER_WEEK }, (_value, index) => addDays(currentWeekStart, index)),
    [currentWeekStart]
  );

  const weekRangeLabel = useMemo(
    () => formatWeekRange(weekDates[0], weekDates[weekDates.length - 1]),
    [weekDates]
  );

  const todayWeekStart = getStartOfWeek(new Date());
  const maxForwardDate = addMonths(new Date(), 1);
  const canMoveBackward = currentWeekStart > todayWeekStart;
  const canMoveForward = addDays(currentWeekStart, CALENDAR_DAYS_PER_WEEK) <= maxForwardDate;

  const selectedRangeMealPlanCount = useMemo(
    () => mealPlans.filter((plan) => plan.date >= rangeStart && plan.date <= rangeEnd).length,
    [mealPlans, rangeEnd, rangeStart]
  );

  const addIngredientToAggregate = (
    aggregate: Map<string, AggregatedIngredient>,
    name: string,
    unit: string,
    quantity: number | null
  ) => {
    const displayName = name.trim().replace(/\s+/g, ' ');
    const normalizedName = normalizeIngredientName(name);
    if (!normalizedName) return;

    const normalizedUnit = normalizeUnit(unit);
    const key = `${normalizedName}::${normalizedUnit}`;
    const existing = aggregate.get(key);

    if (!existing) {
      aggregate.set(key, { name: displayName, unit: normalizedUnit, quantity });
      return;
    }

    if (typeof existing.quantity === 'number' && typeof quantity === 'number') {
      existing.quantity += quantity;
      aggregate.set(key, existing);
      return;
    }

    if (existing.quantity === null && typeof quantity === 'number') {
      existing.quantity = quantity;
      aggregate.set(key, existing);
    }
  };

  const loadMealPlans = async () => {
    try {
      setMealPlanError('');
      setIsLoadingMealPlans(true);

      const familyUserIds = await getFamilyUserIdsForCurrentUser();
      const normalizedUserIds = Array.from(
        new Set(
          (Array.isArray(familyUserIds) ? familyUserIds : [userId])
            .map((id) => String(id || '').trim())
            .filter((id) => id.length > 0)
        )
      );

      if (normalizedUserIds.length === 0) {
        setMealPlanError('Could not find your account to load meal plans.');
        setMealPlans([]);
        return;
      }

      const params = new URLSearchParams({ userIds: normalizedUserIds.join(',') });
      const plans = await queryClient.fetchQuery({
        queryKey: ['mealPlans', { userIds: normalizedUserIds.join(',') }],
        queryFn: async () => {
          const response = await authedFetch(`/api/mealPlans?${params.toString()}`);
          if (!response.ok) throw new Error('Failed to load meal plans.');

          const payload = await response.json();
          return (Array.isArray(payload?.plans) ? payload.plans : []) as MealPlanRecord[];
        },
        staleTime: 30 * 1000,
      });
      const sortedPlans = [...plans].sort((a, b) => a.date.localeCompare(b.date));

      const myRecipes = (await getMyRecipes()) as CustomRecipe[];
      const myRecipeMap = new Map<string, CustomRecipe>();
      (Array.isArray(myRecipes) ? myRecipes : []).forEach((recipe) => {
        const keys = [String(recipe.recipeId || '').trim(), String(recipe.id || '').trim()].filter(Boolean);
        keys.forEach((key) => myRecipeMap.set(key, recipe));
      });

      const spoonacularIds = Array.from(
        new Set(
          sortedPlans
            .filter((plan) => !plan.isMyRecipe)
            .map((plan) => String(plan.recipeId || '').trim())
            .filter((id) => id.length > 0)
        )
      );

      const spoonacularMap = await getSpoonacularRecipesByIds<{ id: string; title?: string }>(
        spoonacularIds,
        process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY || ''
      );

      const enrichedPlans = sortedPlans.map((plan) => {
        if (plan.isMyRecipe) {
          const customRecipe = myRecipeMap.get(String(plan.recipeId || '').trim());
          return {
            ...plan,
            recipeTitle: String(customRecipe?.name || '').trim() || 'Custom recipe',
            recipeImage: String(customRecipe?.imageUrl || '').trim(),
          };
        }

        const spoonacularRecipe = spoonacularMap.get(String(plan.recipeId || '').trim()) as
          | { title?: string; image?: string }
          | undefined;

        return {
          ...plan,
          recipeTitle: String(spoonacularRecipe?.title || '').trim() || 'Recipe',
          recipeImage: String(spoonacularRecipe?.image || '').trim(),
        };
      });

      setMealPlans(enrichedPlans);

      if (sortedPlans.length > 0) {
        setRangeStart(sortedPlans[0].date);
        setRangeEnd(sortedPlans[sortedPlans.length - 1].date);
        setCurrentWeekStart(getStartOfWeek(toDateAtMidday(sortedPlans[0].date) || new Date()));
        setRangeSelectionAnchor('');
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      setRangeStart(today);
      setRangeEnd(today);
      setCurrentWeekStart(getStartOfWeek(new Date()));
      setRangeSelectionAnchor('');
    } catch (error) {
      console.error('Failed to load meal plans:', error);
      setMealPlanError('Could not load meal plans right now. Please try again.');
      setMealPlans([]);
    } finally {
      setIsLoadingMealPlans(false);
    }
  };

  const openGenerateModal = async () => {
    setIsGenerateModalOpen(true);
    await loadMealPlans();
  };

  const closeGenerateModal = () => {
    if (isGeneratingFromMealPlan) return;
    setIsGenerateModalOpen(false);
    setRangeSelectionAnchor('');
  };

  const handlePreviousWeek = () => {
    if (!canMoveBackward) return;
    setCurrentWeekStart((prev) => addDays(prev, -CALENDAR_DAYS_PER_WEEK));
  };

  const handleNextWeek = () => {
    if (!canMoveForward) return;
    setCurrentWeekStart((prev) => addDays(prev, CALENDAR_DAYS_PER_WEEK));
  };

  const handleCalendarDateSelect = (dateKey: string) => {
    if (!rangeSelectionAnchor) {
      setRangeSelectionAnchor(dateKey);
      setRangeStart(dateKey);
      setRangeEnd(dateKey);
      return;
    }

    const nextStart = rangeSelectionAnchor <= dateKey ? rangeSelectionAnchor : dateKey;
    const nextEnd = rangeSelectionAnchor <= dateKey ? dateKey : rangeSelectionAnchor;
    setRangeStart(nextStart);
    setRangeEnd(nextEnd);
    setRangeSelectionAnchor('');
  };

  const generateFromMealPlans = async () => {
    if (!rangeStart || !rangeEnd) {
      setMealPlanError('Please choose a valid date range.');
      return;
    }

    if (rangeStart > rangeEnd) {
      setMealPlanError('Start date must be on or before end date.');
      return;
    }

    try {
      setMealPlanError('');
      setIsGeneratingFromMealPlan(true);

      const plansInRange = mealPlans.filter((plan) => plan.date >= rangeStart && plan.date <= rangeEnd);
      if (plansInRange.length === 0) {
        setMealPlanError('No meal plans were found in that date range.');
        return;
      }

      const myRecipes = (await getMyRecipes()) as CustomRecipe[];
      const myRecipeMap = new Map<string, CustomRecipe>();
      (Array.isArray(myRecipes) ? myRecipes : []).forEach((recipe) => {
        const keys = [String(recipe.recipeId || '').trim(), String(recipe.id || '').trim()].filter(Boolean);
        keys.forEach((key) => myRecipeMap.set(key, recipe));
      });

      const spoonacularIds = Array.from(
        new Set(
          plansInRange
            .filter((plan) => !plan.isMyRecipe)
            .map((plan) => String(plan.recipeId || '').trim())
            .filter((id) => id.length > 0)
        )
      );

      const spoonacularMap = await getSpoonacularRecipesByIds<SpoonacularRecipe>(
        spoonacularIds,
        process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY || ''
      );
      const aggregate = new Map<string, AggregatedIngredient>();

      plansInRange.forEach((plan) => {
        const targetServings = Number(plan.servings);

        if (plan.isMyRecipe) {
          const recipe = myRecipeMap.get(String(plan.recipeId || '').trim());
          if (!recipe) return;

          const baseServings =
            Number(recipe.servings) > 0
              ? Number(recipe.servings)
              : Number.isFinite(targetServings) && targetServings > 0
                ? targetServings
                : 1;
          const multiplier = Number.isFinite(targetServings) && targetServings > 0 ? targetServings / baseServings : 1;

          (Array.isArray(recipe.ingredients) ? recipe.ingredients : []).forEach((ingredient: CustomRecipeIngredient) => {
            const quantity = Number(ingredient.quantity);
            addIngredientToAggregate(
              aggregate,
              String(ingredient.name || ''),
              String(ingredient.measurement || ''),
              Number.isFinite(quantity) ? quantity * multiplier : null
            );
          });
          return;
        }

        const spoonacularRecipe = spoonacularMap.get(String(plan.recipeId || '').trim());
        if (!spoonacularRecipe) return;

        const baseServings =
          Number(spoonacularRecipe.servings) > 0
            ? Number(spoonacularRecipe.servings)
            : Number.isFinite(targetServings) && targetServings > 0
              ? targetServings
              : 1;
        const multiplier = Number.isFinite(targetServings) && targetServings > 0 ? targetServings / baseServings : 1;

        (Array.isArray(spoonacularRecipe.extendedIngredients) ? spoonacularRecipe.extendedIngredients : []).forEach(
          (ingredient) => {
            const quantity = Number(ingredient.amount);
            addIngredientToAggregate(
              aggregate,
              String(ingredient.nameClean || ingredient.name || ingredient.originalName || ''),
              String(ingredient.unit || ''),
              Number.isFinite(quantity) ? quantity * multiplier : null
            );
          }
        );
      });

      const generatedItems = Array.from(aggregate.values())
        .map((ingredient) => {
          const ingredientName = ingredient.name;
          const unit = ingredient.unit;

          if (typeof ingredient.quantity === 'number') {
            const qty = formatQuantity(ingredient.quantity);
            return unit ? `${qty} ${unit} ${ingredientName}`.trim() : `${qty} ${ingredientName}`.trim();
          }

          return ingredientName;
        })
        .filter((item) => item.length > 0);

      if (generatedItems.length === 0) {
        setMealPlanError('No ingredients were found in the selected meal plans.');
        return;
      }

      const dedupedItems = Array.from(new Set([...items, ...generatedItems]));
      setItems(dedupedItems);
      syncCheckedItems(dedupedItems);
      setIsGenerateModalOpen(false);
    } catch (error) {
      console.error('Failed to generate grocery items from meal plans:', error);
      setMealPlanError('Could not generate ingredients right now. Please try again.');
    } finally {
      setIsGeneratingFromMealPlan(false);
    }
  };

  return {
    isGenerateModalOpen,
    isLoadingMealPlans,
    isGeneratingFromMealPlan,
    mealPlanError,
    mealPlans,
    mealPlansByDateType,
    rangeStart,
    rangeEnd,
    rangeSelectionAnchor,
    currentWeekStart,
    weekDates,
    weekRangeLabel,
    canMoveBackward,
    canMoveForward,
    selectedRangeMealPlanCount,
    setRangeStart,
    setRangeEnd,
    setRangeSelectionAnchor,
    openGenerateModal,
    closeGenerateModal,
    handlePreviousWeek,
    handleNextWeek,
    handleCalendarDateSelect,
    generateFromMealPlans,
    getDateKey,
  };
}
