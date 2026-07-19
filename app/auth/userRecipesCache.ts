// Pure helpers for the userRecipes cache — no React, no Firestore — so both the
// imperative write path (useRecipeApi) and the reactive query/mutation hooks share
// one definition of the toggle math and the cache key. Phase 0 of the cache-as-
// source-of-truth refactor (see memory: refactor-6-cache-as-source-of-truth).

export type UserRecipeDoc = {
  id?: string;
  userId: string;
  recipeId: string;
  isMyRecipe: boolean;
  favorite: boolean;
  wantToTry: boolean;
  rating: number | null;
  notes: string | null;
  favoriteOrder: number | null;
  wantToTryOrder: number | null;
};

export type UserRecipeWrite = {
  userId: string;
  recipeId: string;
  isMyRecipe: boolean;
  recipeType: 'favorite' | 'wantToTry' | 'rating';
  ratingValue?: number | null;
};

// Current user first, then family, deduped and trimmed — identical to
// resolveFamilyUserIds in useRecipeApi so a key built here lands on the same
// cache entry as the imperative getUserRecipes read (React Query hashes array
// order, so the order must match too).
export function normalizeUserIdList(userId?: string | null, familyUserIds?: unknown): string[] {
  const list = Array.isArray(familyUserIds) ? familyUserIds : [];
  return Array.from(
    new Set(
      [userId, ...list].map((id) => String(id ?? '').trim()).filter((id) => id.length > 0)
    )
  );
}

export const userRecipesQueryKey = (userId: string, familyUserIds: string[]) =>
  ['userRecipes', { userId, familyUserIds }] as const;

export const sameUserRecipe = (
  docRecipeId: unknown,
  docIsMyRecipe: unknown,
  recipeId: string,
  isMyRecipe: boolean
) => String(docRecipeId) === String(recipeId) && Boolean(docIsMyRecipe) === Boolean(isMyRecipe);

// A doc with nothing left to represent is dropped rather than kept as an empty
// husk — matches isUserRecipeDataEmpty in useRecipeApi.
export const isUserRecipeDocEmpty = (d: Pick<UserRecipeDoc, 'favorite' | 'wantToTry' | 'rating' | 'notes'>) =>
  !d.favorite && !d.wantToTry && !d.rating && !String(d.notes ?? '').trim();

// The single source of truth for the favorite/wantToTry/rating toggle. Carries
// notes/order forward (the write replaces the whole doc, no merge) and stamps a
// new order when a list flag turns on. Used by the Firestore write and the
// optimistic cache update so they can never disagree.
export function computeNextUserRecipe(
  existing: Partial<UserRecipeDoc> | null | undefined,
  { userId, recipeId, isMyRecipe, recipeType, ratingValue }: UserRecipeWrite
): UserRecipeDoc {
  const favorite = recipeType === 'favorite' ? !existing?.favorite : Boolean(existing?.favorite);
  const wantToTry = recipeType === 'wantToTry' ? !existing?.wantToTry : Boolean(existing?.wantToTry);
  return {
    userId,
    recipeId,
    isMyRecipe,
    favorite,
    wantToTry,
    rating: recipeType === 'rating' ? ratingValue ?? null : existing?.rating ?? null,
    notes: existing?.notes ?? null,
    favoriteOrder: favorite ? existing?.favoriteOrder ?? Date.now() : existing?.favoriteOrder ?? null,
    wantToTryOrder: wantToTry ? existing?.wantToTryOrder ?? Date.now() : existing?.wantToTryOrder ?? null,
  };
}

// Optimistic list patch: upsert the toggled doc, or drop it when it goes empty —
// mirroring the Firestore setDoc/deleteDoc branch. Keeps the existing doc's `id`.
export function applyUserRecipeToggleToList(
  docs: UserRecipeDoc[] | undefined,
  params: UserRecipeWrite
): UserRecipeDoc[] {
  const list = Array.isArray(docs) ? docs.slice() : [];
  const index = list.findIndex((d) =>
    sameUserRecipe(d.recipeId, d.isMyRecipe, params.recipeId, params.isMyRecipe));
  const next = computeNextUserRecipe(index >= 0 ? list[index] : null, params);

  if (isUserRecipeDocEmpty(next)) {
    return index >= 0 ? [...list.slice(0, index), ...list.slice(index + 1)] : list;
  }
  if (index >= 0) {
    list[index] = { ...list[index], ...next };
    return list;
  }
  return [...list, next];
}
