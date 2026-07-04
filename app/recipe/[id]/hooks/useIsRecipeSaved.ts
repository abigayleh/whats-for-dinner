import { useEffect, useState } from 'react';
import { useAuth } from '../../../AuthContext';

export function useIsRecipeSaved(recipeId: string) {
  const { user, getUserRecipeById, getUserFolders } = useAuth();
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (!user || !recipeId) {
      setIsSaved(false);
      return;
    }

    const checkSaved = async () => {
      try {
        const [userRecipe, folders] = await Promise.all([
          getUserRecipeById(recipeId, { isMyRecipe: false }),
          getUserFolders(),
        ]);

        const inFolder = (Array.isArray(folders) ? folders : []).some((folder) =>
          (folder.recipes || []).some((ref: { recipeId: string; isMyRecipe: boolean }) => !ref.isMyRecipe && ref.recipeId === recipeId)
        );

        setIsSaved(Boolean(userRecipe?.favorite || userRecipe?.wantToTry || inFolder));
      } catch (error) {
        console.error('Error checking if recipe is saved:', error);
        setIsSaved(false);
      }
    };

    checkSaved();
  }, [recipeId, user, getUserRecipeById, getUserFolders]);

  return isSaved;
}
