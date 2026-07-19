import { useUserRecipeStatus } from '../../../hooks/useUserRecipesQuery';
import { useUserFoldersQuery } from '../../../hooks/useUserFoldersQuery';
import type { UserFolder } from '../../../savedRecipes/types';

// True when this Spoonacular recipe is favorited, want-to-tried, or in any folder — read
// straight from the shared query caches, so a save/unsave anywhere updates it reactively.
export function useIsRecipeSaved(recipeId: string) {
  const { favorite, wantToTry } = useUserRecipeStatus(recipeId, false);
  const folders = (useUserFoldersQuery().data ?? []) as UserFolder[];

  const inFolder = folders.some((folder) =>
    (folder.recipes ?? []).some((ref) => !ref.isMyRecipe && String(ref.recipeId) === String(recipeId))
  );

  return Boolean(favorite || wantToTry || inFolder);
}
