"use client";

const CACHE_KEY = 'spoonacularRecipeCache:v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6;
const MAX_CACHE_ITEMS = 800;
const BULK_CHUNK_SIZE = 60;

type CacheableRecipe = {
  id: string | number;
};

type CacheEntry<T extends CacheableRecipe> = {
  recipe: T;
  cachedAt: number;
};

let memoryCache: Map<string, CacheEntry<CacheableRecipe>> | null = null;

function normalizeId(id: string | number | null | undefined): string {
  return String(id ?? '').trim();
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

function ensureCacheLoaded() {
  if (memoryCache) return;

  memoryCache = new Map<string, CacheEntry<CacheableRecipe>>();
  if (typeof window === 'undefined') return;

  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw) as Record<string, CacheEntry<CacheableRecipe>>;
    const now = Date.now();
    Object.entries(parsed).forEach(([id, entry]) => {
      if (!entry?.recipe) return;
      if (now - Number(entry.cachedAt || 0) > CACHE_TTL_MS) return;
      memoryCache?.set(id, entry);
    });
  } catch (error) {
    console.error('Failed to load Spoonacular cache:', error);
  }
}

function persistCache() {
  if (typeof window === 'undefined' || !memoryCache) return;

  try {
    const entries = Array.from(memoryCache.entries());
    const serialized: Record<string, CacheEntry<CacheableRecipe>> = {};
    entries.forEach(([id, entry]) => {
      serialized[id] = entry;
    });
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(serialized));
  } catch (error) {
    console.error('Failed to persist Spoonacular cache:', error);
  }
}

function pruneCache() {
  if (!memoryCache) return;

  const now = Date.now();
  Array.from(memoryCache.entries()).forEach(([id, entry]) => {
    if (now - Number(entry.cachedAt || 0) > CACHE_TTL_MS) {
      memoryCache?.delete(id);
    }
  });

  if (memoryCache.size <= MAX_CACHE_ITEMS) return;

  const oldestFirst = Array.from(memoryCache.entries()).sort(
    (a, b) => Number(a[1].cachedAt || 0) - Number(b[1].cachedAt || 0)
  );
  const removeCount = memoryCache.size - MAX_CACHE_ITEMS;
  oldestFirst.slice(0, removeCount).forEach(([id]) => {
    memoryCache?.delete(id);
  });
}

function setCachedRecipes<T extends CacheableRecipe>(recipes: T[]) {
  ensureCacheLoaded();
  if (!memoryCache || recipes.length === 0) return;

  const cachedAt = Date.now();
  recipes.forEach((recipe) => {
    const id = normalizeId(recipe?.id);
    if (!id) return;
    memoryCache?.set(id, { recipe, cachedAt });
  });

  pruneCache();
  persistCache();
}

export async function getSpoonacularRecipesByIds<T extends CacheableRecipe>(
  recipeIds: Array<string | number>,
  apiKey: string
): Promise<Map<string, T>> {
  ensureCacheLoaded();
  pruneCache();

  const normalizedIds = Array.from(
    new Set(recipeIds.map((id) => normalizeId(id)).filter((id) => id.length > 0))
  );

  const results = new Map<string, T>();
  const missingIds: string[] = [];

  normalizedIds.forEach((id) => {
    const cachedRecipe = memoryCache?.get(id)?.recipe as T | undefined;
    if (cachedRecipe) {
      results.set(id, cachedRecipe);
      return;
    }
    missingIds.push(id);
  });

  if (missingIds.length > 0) {
    const missingChunks = chunk(missingIds, BULK_CHUNK_SIZE);

    for (const idsChunk of missingChunks) {
      const url = `https://api.spoonacular.com/recipes/informationBulk?ids=${idsChunk.join(',')}&apiKey=${apiKey}`;
      try {
        const response = await fetch(url);
        if (!response.ok) {
          console.error('Failed Spoonacular bulk fetch:', response.status);
          continue;
        }

        const fetchedRecipes = (await response.json()) as T[];
        setCachedRecipes(fetchedRecipes);
        fetchedRecipes.forEach((recipe) => {
          const id = normalizeId(recipe?.id);
          if (!id) return;
          results.set(id, recipe);
        });
      } catch (error) {
        console.error('Error fetching Spoonacular recipes:', error);
      }
    }
  }

  return results;
}