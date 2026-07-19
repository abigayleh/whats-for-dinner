"use client";

import { useMemo } from 'react';
import { useUserRecipesQuery } from '../../hooks/useUserRecipesQuery';
import { useMyRecipesQuery } from '../../hooks/useMyRecipesQuery';
import { useUserFoldersQuery } from '../../hooks/useUserFoldersQuery';
import { useSavedSpoonacularDetails } from '../../hooks/useSavedSpoonacularDetails';
import { getSpoonacularIngredientNames } from '../../components/recipeFolders/spoonacularIngredients';
import { mapCustomRecipeToRecipe } from '../utils';
import type { UserRecipeDoc } from '../../auth/userRecipesCache';
import type {
  CustomRecipe,
  FolderRecipeRef,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
  SpoonacularBulkRecipe,
  UserFolder,
} from '../types';

type RecipeRef = {
  recipeId: string;
  isMyRecipe: boolean;
  docId?: string;
  order?: number | null;
  notes?: string | null;
};

// Dedupe by identity before hydrating (my-recipe and external ids can collide) — mirrors the
// old mount-effect fetch's Map-based dedupe.
function dedupeRefs(refs: RecipeRef[]): RecipeRef[] {
  return Array.from(new Map(refs.map((ref) => [`${ref.isMyRecipe ? 'my' : 'ext'}:${ref.recipeId}`, ref])).values());
}

function withOrderField(
  orderField: 'favoriteOrder' | 'wantToTryOrder',
  order: number | null | undefined
): Pick<Recipe, 'favoriteOrder' | 'wantToTryOrder'> {
  return orderField === 'favoriteOrder' ? { favoriteOrder: order ?? undefined } : { wantToTryOrder: order ?? undefined };
}

function hydrateRefs(
  refs: RecipeRef[],
  myRecipeMap: Map<string, CustomRecipe>,
  spoonacularMap: Map<string, SpoonacularBulkRecipe>,
  orderField: 'favoriteOrder' | 'wantToTryOrder'
): Recipe[] {
  return dedupeRefs(refs)
    .map((ref) => {
      if (ref.isMyRecipe) {
        const myRecipe = myRecipeMap.get(ref.recipeId);
        if (!myRecipe) return null;
        return {
          ...mapCustomRecipeToRecipe(myRecipe),
          docId: ref.docId,
          ...withOrderField(orderField, ref.order),
          notes: ref.notes ?? undefined,
        } as Recipe;
      }

      const spoonRecipe = spoonacularMap.get(ref.recipeId);
      if (!spoonRecipe) return null;
      return {
        ...spoonRecipe,
        // Keep the id exactly as stored on the userRecipes doc — rebuilding it from the
        // Spoonacular response can silently mismatch (see CLAUDE.md's stored-id rule).
        id: ref.recipeId,
        isMyRecipe: false,
        ingredients: getSpoonacularIngredientNames(spoonRecipe),
        docId: ref.docId,
        ...withOrderField(orderField, ref.order),
        notes: ref.notes ?? undefined,
      } as Recipe;
    })
    .filter((recipe): recipe is Recipe => Boolean(recipe))
    .sort((a, b) => ((a[orderField] as number) ?? Infinity) - ((b[orderField] as number) ?? Infinity));
}

function resolveFolderRecipe(
  ref: FolderRecipeRef,
  myRecipeMap: Map<string, CustomRecipe>,
  spoonacularMap: Map<string, SpoonacularBulkRecipe>
): ResolvedFolderRecipe | null {
  if (ref.isMyRecipe) {
    const myRecipe = myRecipeMap.get(String(ref.recipeId));
    if (!myRecipe) return null;
    return {
      recipeId: ref.recipeId,
      title: myRecipe.name,
      image: myRecipe.imageUrl || '',
      isMyRecipe: true,
      ingredients: (myRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
      readyInMinutes: myRecipe.cookTime ?? 0,
    };
  }

  const spoonRecipe = spoonacularMap.get(String(ref.recipeId));
  if (!spoonRecipe) return null;
  return {
    // Keep the id exactly as stored on the folder doc — see the stored-id rule in CLAUDE.md.
    recipeId: String(ref.recipeId),
    title: spoonRecipe.title,
    image: spoonRecipe.image,
    isMyRecipe: false,
    ingredients: getSpoonacularIngredientNames(spoonRecipe),
    spoonacularScore: spoonRecipe.spoonacularScore,
    readyInMinutes: spoonRecipe.readyInMinutes,
  };
}

// Derives Saved Recipes' favorites/wantToTry/myRecipes/folders straight from the reactive
// query caches instead of a one-shot mount fetch — a toggle anywhere (this page, a card on
// another page) recomputes these automatically.
export function useSavedRecipesData() {
  const userRecipesQuery = useUserRecipesQuery();
  const myRecipesQuery = useMyRecipesQuery();
  const foldersQuery = useUserFoldersQuery();

  const userRecipeDocs = useMemo(() => (userRecipesQuery.data ?? []) as UserRecipeDoc[], [userRecipesQuery.data]);
  const folderDocs = useMemo(() => (foldersQuery.data ?? []) as UserFolder[], [foldersQuery.data]);

  const myRecipes = useMemo(
    () =>
      [...((myRecipesQuery.data ?? []) as CustomRecipe[])].sort(
        (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity)
      ),
    [myRecipesQuery.data]
  );

  const myRecipeMap = useMemo(() => {
    const map = new Map<string, CustomRecipe>();
    myRecipes.forEach((recipe) => {
      if (recipe.recipeId) map.set(String(recipe.recipeId), recipe);
      if (recipe.id) map.set(String(recipe.id), recipe);
    });
    return map;
  }, [myRecipes]);

  const favoriteRefs = useMemo(
    () =>
      userRecipeDocs
        .filter((d) => d.favorite)
        .map((d) => ({
          recipeId: String(d.recipeId),
          isMyRecipe: Boolean(d.isMyRecipe),
          docId: d.id,
          order: d.favoriteOrder,
          notes: d.notes,
        }))
        .filter((ref) => Boolean(ref.recipeId)),
    [userRecipeDocs]
  );

  const wantToTryRefs = useMemo(
    () =>
      userRecipeDocs
        .filter((d) => d.wantToTry)
        .map((d) => ({
          recipeId: String(d.recipeId),
          isMyRecipe: Boolean(d.isMyRecipe),
          docId: d.id,
          order: d.wantToTryOrder,
          notes: d.notes,
        }))
        .filter((ref) => Boolean(ref.recipeId)),
    [userRecipeDocs]
  );

  const spoonacularIds = useMemo(() => {
    const ids = new Set<string>();
    favoriteRefs.forEach((ref) => {
      if (!ref.isMyRecipe) ids.add(ref.recipeId);
    });
    wantToTryRefs.forEach((ref) => {
      if (!ref.isMyRecipe) ids.add(ref.recipeId);
    });
    folderDocs.forEach((folder) =>
      (Array.isArray(folder.recipes) ? folder.recipes : []).forEach((ref) => {
        if (!ref.isMyRecipe && ref.recipeId) ids.add(String(ref.recipeId));
      })
    );
    return Array.from(ids);
  }, [favoriteRefs, wantToTryRefs, folderDocs]);

  const spoonacularQuery = useSavedSpoonacularDetails(spoonacularIds);
  const spoonacularMap = useMemo(
    () => spoonacularQuery.data ?? new Map<string, SpoonacularBulkRecipe>(),
    [spoonacularQuery.data]
  );

  const savedRecipes = useMemo(
    () => hydrateRefs(favoriteRefs, myRecipeMap, spoonacularMap, 'favoriteOrder'),
    [favoriteRefs, myRecipeMap, spoonacularMap]
  );

  const wantToTry = useMemo(
    () => hydrateRefs(wantToTryRefs, myRecipeMap, spoonacularMap, 'wantToTryOrder'),
    [wantToTryRefs, myRecipeMap, spoonacularMap]
  );

  const folders: FolderWithResolvedRecipes[] = useMemo(() => {
    const resolved = folderDocs.map((folder) => {
      const refs = Array.isArray(folder.recipes) ? folder.recipes : [];
      const resolvedRecipes = refs
        .map((ref) => resolveFolderRecipe(ref, myRecipeMap, spoonacularMap))
        .filter((recipe): recipe is ResolvedFolderRecipe => recipe !== null);

      return {
        id: folder.id,
        name: folder.name,
        userId: folder.userId,
        recipes: refs,
        resolvedRecipes,
        order: folder.order,
        parentId: folder.parentId,
      };
    });

    // Firestore returns folders unordered — sort by the stamped `order` so drag-reorder's
    // rewrite-the-whole-list write lines up with what's rendered.
    return resolved.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [folderDocs, myRecipeMap, spoonacularMap]);

  const isLoading =
    userRecipesQuery.isLoading ||
    myRecipesQuery.isLoading ||
    foldersQuery.isLoading ||
    (spoonacularIds.length > 0 && spoonacularQuery.isLoading);

  return { savedRecipes, wantToTry, myRecipes, folders, userRecipeDocs, isLoading };
}
