import type { CustomRecipe, Recipe, ResolvedFolderRecipe, UserRatingMap, UserRecipes } from './types';

export function mapCustomRecipeToRecipe(recipe: CustomRecipe): Recipe {
  return {
    id: String(recipe.recipeId || recipe.id || ''),
    title: recipe.name,
    image: recipe.imageUrl || '',
    readyInMinutes: recipe.cookTime ?? 0,
    isMyRecipe: true,
    ingredients: (recipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
  };
}

export function mapFolderRecipeToRecipe(recipe: ResolvedFolderRecipe): Recipe {
  return {
    id: recipe.recipeId,
    title: recipe.title,
    image: recipe.image,
    isMyRecipe: recipe.isMyRecipe,
    ingredients: recipe.ingredients,
    spoonacularScore: recipe.spoonacularScore,
    readyInMinutes: recipe.readyInMinutes,
  };
}

export function userRatingKey(recipeId: string | number, isMyRecipe?: boolean): string {
  return `${isMyRecipe ? 'my' : 'ext'}:${String(recipeId)}`;
}

// userRecipes is family-wide, so a recipe can carry ratings from several members. Your own
// wins; a relative's shows only when you haven't rated it, so a shared recipe still has stars.
// Typed as a pick of the fields actually read, so both UserRecipes and the reactive
// UserRecipeDoc (whose order fields are `| null` rather than `| undefined`) satisfy it.
export function buildUserRatingMap(
  docs: Pick<UserRecipes, 'recipeId' | 'isMyRecipe' | 'rating' | 'userId'>[],
  currentUserId?: string
): UserRatingMap {
  const ratings: UserRatingMap = {};
  const ownRating = new Set<string>();

  docs.forEach((doc) => {
    if (typeof doc.rating !== 'number' || doc.rating <= 0) return;
    const key = userRatingKey(doc.recipeId, doc.isMyRecipe);
    const isOwn = Boolean(currentUserId) && doc.userId === currentUserId;
    if (ownRating.has(key) && !isOwn) return;
    if (isOwn) ownRating.add(key);
    ratings[key] = doc.rating;
  });

  return ratings;
}
