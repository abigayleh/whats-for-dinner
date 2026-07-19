"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BrowseRecipesCacheData, BrowseRecipesFiltersCacheData, Recipe } from '../types';
import type { UseBrowseRecipesResult } from './types';
const BROWSE_RECIPES_CACHE_KEY = 'browseRecipes:default';
const BROWSE_RECIPES_FILTERS_KEY = 'browseRecipesFilters:default';
const BROWSE_RECIPES_CACHE_TTL_MS = 5 * 60 * 1000;
const MIN_API_REQUEST_INTERVAL_MS = 2000;

let inFlightDefaultRecipesRequest: Promise<{ recipes?: Recipe[] }> | null = null;

// Spoonacular's random/complexSearch endpoints return overlapping ids across pages, so
// infinite-scroll appends can repeat a recipe — dedupe by id to keep React keys unique.
const dedupeById = (recipes: Recipe[]): Recipe[] => {
  const seen = new Set<Recipe['id']>();
  return recipes.filter((recipe) => {
    if (seen.has(recipe.id)) return false;
    seen.add(recipe.id);
    return true;
  });
};

export function useBrowseRecipes(): UseBrowseRecipesResult {
  const [recipeList, setRecipeList] = useState<Recipe[]>([]);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const recipeCountRef = useRef(0);
  const skipNextAutoLoadRef = useRef(false);
  const lastApiRequestAtRef = useRef(0);

  const throttleApiRequest = useCallback(async () => {
    const elapsed = Date.now() - lastApiRequestAtRef.current;
    if (elapsed < MIN_API_REQUEST_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, MIN_API_REQUEST_INTERVAL_MS - elapsed));
    }
    lastApiRequestAtRef.current = Date.now();
  }, []);

  const [protein, setProtein] = useState([0, 150]);
  const [carbs, setCarbs] = useState([0, 200]);
  const [fat, setFat] = useState([0, 80]);
  const [sugar, setSugar] = useState([0, 50]);
  const [cookingTime, setCookingTime] = useState([0, 180]);
  const [price, setPrice] = useState([0, 100]);
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [diets, setDiets] = useState<string[]>([]);
  const [blacklists, setBlacklists] = useState<string[]>([]);
  const [mealTypes, setMealTypes] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearchQuery, setAppliedSearchQuery] = useState('');
  const [filtersHydrated, setFiltersHydrated] = useState(false);

  const updateProtein = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) setProtein(newValue);
  };
  const updateCarbs = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) setCarbs(newValue);
  };
  const updateFat = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) setFat(newValue);
  };
  const updateSugar = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) setSugar(newValue);
  };
  const updateCookingTime = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) setCookingTime(newValue);
  };
  const updatePrice = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) setPrice(newValue);
  };

  const hasValidImageUrl = (imageUrl: unknown): imageUrl is string => {
    if (typeof imageUrl !== 'string') return false;
    const trimmed = imageUrl.trim();
    if (!trimmed) return false;

    try {
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  };

  const fetchRecipes = useCallback(async (forceRefresh = false, append = false) => {
    const hasExistingRecipes = recipeCountRef.current > 0;
    const shouldUseBackgroundLoading = append || (forceRefresh && hasExistingRecipes);
    const filterIsEmpty = (
      protein[0] === 0 && protein[1] === 150 &&
      carbs[0] === 0 && carbs[1] === 200 &&
      fat[0] === 0 && fat[1] === 80 &&
      sugar[0] === 0 && sugar[1] === 50 &&
      cookingTime[0] === 0 && cookingTime[1] === 180 &&
      price[0] === 0 && price[1] === 100 &&
      ingredients.length === 0 &&
      cuisines.length === 0 &&
      diets.length === 0 &&
      blacklists.length === 0 &&
      mealTypes.length === 0 &&
      appliedSearchQuery.trim().length === 0
    );

    try {
      if (shouldUseBackgroundLoading) {
        setIsFetchingMore(true);
      } else {
        setLoading(true);
      }

      if (filterIsEmpty) {
        if (!append && !forceRefresh && typeof window !== 'undefined') {
          const rawCache = sessionStorage.getItem(BROWSE_RECIPES_CACHE_KEY);
          if (rawCache) {
            try {
              const parsedCache = JSON.parse(rawCache) as BrowseRecipesCacheData;
              const isFresh = Date.now() - parsedCache.cachedAt < BROWSE_RECIPES_CACHE_TTL_MS;
              const cachedRecipes = Array.isArray(parsedCache.recipes)
                ? parsedCache.recipes.filter((recipe) => hasValidImageUrl(recipe?.image))
                : [];
              if (isFresh && cachedRecipes.length > 0) {
                setRecipeList(cachedRecipes);
                recipeCountRef.current = cachedRecipes.length;
                setLoading(false);
                return;
              }
            } catch (cacheError) {
              console.error('Error reading browse recipes cache:', cacheError);
            }
          }
        }

        if (!append && !forceRefresh && !inFlightDefaultRecipesRequest) {
          inFlightDefaultRecipesRequest = throttleApiRequest()
            .then(() => fetch(`https://api.spoonacular.com/recipes/random?number=20&apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}`))
            .then((res) => res.json())
            .finally(() => {
              inFlightDefaultRecipesRequest = null;
            });
        }

        const data = append || forceRefresh
          ? await throttleApiRequest()
            .then(() => fetch(`https://api.spoonacular.com/recipes/random?number=20&apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}`))
            .then((res) => res.json())
          : await inFlightDefaultRecipesRequest;
        const nextRecipes = Array.isArray(data?.recipes)
          ? data.recipes.filter((recipe: Recipe) => hasValidImageUrl(recipe?.image))
          : [];
        setRecipeList((prev) => {
          const updatedRecipes = dedupeById(append ? [...prev, ...nextRecipes] : nextRecipes);
          recipeCountRef.current = updatedRecipes.length;
          return updatedRecipes;
        });

        if (!append && typeof window !== 'undefined') {
          const cachePayload: BrowseRecipesCacheData = {
            recipes: nextRecipes,
            cachedAt: Date.now(),
          };
          sessionStorage.setItem(BROWSE_RECIPES_CACHE_KEY, JSON.stringify(cachePayload));
        }

        setHasMore(true);
        setLoading(false);
      } else {
        const offset = append ? recipeCountRef.current : 0;
        await throttleApiRequest();
        const res = await fetch(
          `https://api.spoonacular.com/recipes/complexSearch?number=20&apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}
          &offset=${offset}
          ${appliedSearchQuery ? `&query=${encodeURIComponent(appliedSearchQuery)}` : ''}
          &minProtein=${protein[0]}&maxProtein=${protein[1]}
          &minCarbs=${carbs[0]}&maxCarbs=${carbs[1]}
          &minFat=${fat[0]}&maxFat=${fat[1]}
          &minSugar=${sugar[0]}&maxSugar=${sugar[1]}
          &maxCookingTime=${cookingTime[1]}
          &maxPrice=${price[1]}
          ${ingredients.length ? `&includeIngredients=${ingredients.join(',')}` : ''}
          ${cuisines.length ? `&cuisine=${cuisines.join(',')}` : ''}
          ${diets.length ? `&diet=${diets.join(',')}` : ''}
          ${blacklists.length ? `&excludeIngredients=${blacklists.join(',')}` : ''}
          ${mealTypes.length ? `&type=${mealTypes.join(',')}` : ''}`.replace(/\s+/g, '')
        );
        const data = await res.json();
        const nextResultsRaw = Array.isArray(data?.results) ? data.results : [];
        const nextResults = nextResultsRaw.filter((recipe: Recipe) => hasValidImageUrl(recipe?.image));
        setRecipeList((prev) => dedupeById(append ? [...prev, ...nextResults] : nextResults));
        // Advance the paging offset by the raw page size, not the deduped/image-filtered
        // length, so the next complexSearch page doesn't re-request rows we already have.
        recipeCountRef.current = (append ? recipeCountRef.current : 0) + nextResultsRaw.length;
        setHasMore(nextResultsRaw.length === 20);
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching recipes:', error);
      setLoading(false);
    } finally {
      setIsFetchingMore(false);
    }
  }, [protein, carbs, fat, sugar, cookingTime, price, ingredients, cuisines, diets, blacklists, mealTypes, appliedSearchQuery, throttleApiRequest]);

  // Restore persisted filters + applied search once on mount, then unblock the initial fetch.
  useEffect(() => {
    if (typeof window === 'undefined') {
      setFiltersHydrated(true);
      return;
    }
    const raw = sessionStorage.getItem(BROWSE_RECIPES_FILTERS_KEY);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as BrowseRecipesFiltersCacheData;
        const isRange = (value: unknown): value is number[] =>
          Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === 'number');
        const isStringList = (value: unknown): value is string[] =>
          Array.isArray(value) && value.every((s) => typeof s === 'string');
        if (isRange(saved.protein)) setProtein(saved.protein);
        if (isRange(saved.carbs)) setCarbs(saved.carbs);
        if (isRange(saved.fat)) setFat(saved.fat);
        if (isRange(saved.sugar)) setSugar(saved.sugar);
        if (isRange(saved.cookingTime)) setCookingTime(saved.cookingTime);
        if (isRange(saved.price)) setPrice(saved.price);
        if (isStringList(saved.ingredients)) setIngredients(saved.ingredients);
        if (isStringList(saved.cuisines)) setCuisines(saved.cuisines);
        if (isStringList(saved.diets)) setDiets(saved.diets);
        if (isStringList(saved.blacklists)) setBlacklists(saved.blacklists);
        if (isStringList(saved.mealTypes)) setMealTypes(saved.mealTypes);
        if (typeof saved.search === 'string') {
          setSearchInput(saved.search);
          setAppliedSearchQuery(saved.search);
        }
      } catch (error) {
        console.error('Error reading browse filters cache:', error);
      }
    }
    setFiltersHydrated(true);
  }, []);

  // Persist filters + applied search on change, but only after hydration so defaults never
  // clobber the stored blob before it's read.
  useEffect(() => {
    if (!filtersHydrated || typeof window === 'undefined') return;
    const payload: BrowseRecipesFiltersCacheData = {
      protein, carbs, fat, sugar, cookingTime, price,
      ingredients, cuisines, diets, blacklists, mealTypes,
      search: appliedSearchQuery,
    };
    sessionStorage.setItem(BROWSE_RECIPES_FILTERS_KEY, JSON.stringify(payload));
  }, [filtersHydrated, protein, carbs, fat, sugar, cookingTime, price, ingredients, cuisines, diets, blacklists, mealTypes, appliedSearchQuery]);

  // Gated on hydration so a default fetch and a restored fetch don't both fire on load.
  useEffect(() => {
    if (!filtersHydrated) return;
    setHasMore(true);
    fetchRecipes(false, false);
  }, [fetchRecipes, filtersHydrated]);

  const handleRefreshRecipes = useCallback(() => {
    skipNextAutoLoadRef.current = true;
    fetchRecipes(true, false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [fetchRecipes]);

  const handleApplySearch = useCallback(() => {
    const normalizedSearch = searchInput.trim();
    skipNextAutoLoadRef.current = true;
    setHasMore(true);

    if (normalizedSearch === appliedSearchQuery) {
      fetchRecipes(true, false);
      return;
    }

    setAppliedSearchQuery(normalizedSearch);
  }, [searchInput, appliedSearchQuery, fetchRecipes]);

  useEffect(() => {
    const normalizedSearch = searchInput.trim();
    if (normalizedSearch === appliedSearchQuery) return;

    const debounceTimer = setTimeout(() => {
      skipNextAutoLoadRef.current = true;
      setHasMore(true);
      setAppliedSearchQuery(normalizedSearch);
    }, 700);

    return () => {
      clearTimeout(debounceTimer);
    };
  }, [searchInput, appliedSearchQuery]);

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (!firstEntry.isIntersecting) return;
        if (skipNextAutoLoadRef.current) {
          skipNextAutoLoadRef.current = false;
          return;
        }
        if (loading || isFetchingMore || !hasMore || filterModalOpen) return;
        fetchRecipes(false, true);
      },
      { rootMargin: '280px 0px' }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [loading, isFetchingMore, hasMore, filterModalOpen, fetchRecipes]);

  return {
    recipeList,
    filterModalOpen,
    loading,
    isFetchingMore,
    searchInput,
    loadMoreRef,
    setFilterModalOpen,
    setSearchInput,
    handleApplySearch,
    handleRefreshRecipes,
    filterProps: {
      protein,
      updateProtein,
      carbs,
      updateCarbs,
      fat,
      updateFat,
      sugar,
      updateSugar,
      cookingTime,
      updateCookingTime,
      price,
      updatePrice,
      ingredients,
      updateIngredients: setIngredients,
      cuisines,
      updateCuisines: setCuisines,
      diets,
      updateDiets: setDiets,
      blacklists,
      updateBlacklists: setBlacklists,
      mealTypes,
      updateMealTypes: setMealTypes,
    },
  };
}