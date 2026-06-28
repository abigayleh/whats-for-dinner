"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '../../AuthContext';
import type {
  CustomRecipe,
  EditableIngredient,
  FolderWithResolvedRecipes,
  Recipe,
  ResolvedFolderRecipe,
  SavedRecipesCacheData,
  SpoonacularBulkRecipe,
  UserFolder,
  UserRecipes,
} from '../types';
import type { SavedRecipesHookResult } from './types';
import { getSpoonacularRecipesByIds } from '../../utils/spoonacularRecipeCache';
import { parseQuantityInput } from '../../utils/parseQuantity';
import type { FolderSortOption } from '../../components/recipeFolders/types';
import { useFolderSearch } from '../../components/recipeFolders/useFolderSearch';
import { useFolderOrdering } from '../../components/recipeFolders/useFolderOrdering';
import { getSpoonacularIngredientNames } from '../../components/recipeFolders/spoonacularIngredients';

export function useSavedRecipesPage(): SavedRecipesHookResult {
  const {
    user,
    addRecipeToUser,
    getUserRecipes,
    getMyRecipes,
    getUserFolders,
    createUserFolder,
    updateUserFolderName,
    deleteUserFolder,
    reorderUserFolders,
    addRecipeToFolder,
    removeRecipeFromFolder,
    updateMyRecipe,
    deleteMyRecipe,
  } = useAuth();

  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [wantToTry, setWantToTry] = useState<Recipe[]>([]);
  const [myRecipes, setMyRecipes] = useState<CustomRecipe[]>([]);
  const [folders, setFolders] = useState<FolderWithResolvedRecipes[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingRecipeId, setDeletingRecipeId] = useState<string | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [recipePendingDelete, setRecipePendingDelete] = useState<CustomRecipe | null>(null);
  const [isFolderEditOpen, setIsFolderEditOpen] = useState(false);
  const [isFolderDeleteOpen, setIsFolderDeleteOpen] = useState(false);
  const [folderPendingAction, setFolderPendingAction] = useState<FolderWithResolvedRecipes | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [isSavingFolderEdit, setIsSavingFolderEdit] = useState(false);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [isRecipeFolderModalOpen, setIsRecipeFolderModalOpen] = useState(false);
  const [folderTargetRecipeId, setFolderTargetRecipeId] = useState('');
  const [savingRecipeFolderId, setSavingRecipeFolderId] = useState<string | null>(null);
  const [removingFolderRecipeKey, setRemovingFolderRecipeKey] = useState<string | null>(null);
  const [expandedPanel, setExpandedPanel] = useState<string | false>('');
  const [folderSearch, setFolderSearch] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [folderSort, setFolderSort] = useState<FolderSortOption>('custom');

  const [editRecipeId, setEditRecipeId] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editIngredients, setEditIngredients] = useState<EditableIngredient[]>([]);
  const [editSteps, setEditSteps] = useState<string[]>([]);
  const [ingredientNameInput, setIngredientNameInput] = useState('');
  const [ingredientQuantityInput, setIngredientQuantityInput] = useState('');
  const [ingredientMeasurementInput, setIngredientMeasurementInput] = useState('cups');
  const [stepInput, setStepInput] = useState('');

  const visibleFolders = useFolderSearch({
    folders,
    folderSearch,
    folderSort,
    getFolderName: (folder) => folder.name,
    getFolderOrder: (folder) => folder.order,
    getFolderRecipeCount: (folder) => folder.resolvedRecipes.length,
  });

  const { reorderFolders } = useFolderOrdering(folders, setFolders, reorderUserFolders);

  const activeSection = expandedPanel || 'myRecipes';
  const activeFolder =
    typeof activeSection === 'string' && activeSection.startsWith('folder:')
      ? folders.find((folder) => `folder:${folder.id || folder.name}` === activeSection) || null
      : null;

  const getAccordionCacheKey = () => {
    if (!user?.uid) return null;
    return `savedRecipesAccordion:${user.uid}`;
  };

  const readCache = (): SavedRecipesCacheData | null => {
    // Cache disabled for Saved Recipes page
    return null;
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const writeCache = (cacheData?: SavedRecipesCacheData) => {
    // Cache disabled for Saved Recipes page
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const accordionCacheKey = getAccordionCacheKey();
    if (!accordionCacheKey) return;

    const cachedPanel = sessionStorage.getItem(accordionCacheKey);
    if (cachedPanel) {
      setExpandedPanel(cachedPanel);
    } else {
      setExpandedPanel('myRecipes');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const setExpandedPanelWithCache = (nextExpanded: string | false) => {
    setExpandedPanel(nextExpanded);

    if (typeof window === 'undefined') return;
    const accordionCacheKey = getAccordionCacheKey();
    if (!accordionCacheKey) return;

    if (nextExpanded) {
      sessionStorage.setItem(accordionCacheKey, nextExpanded);
    } else {
      sessionStorage.removeItem(accordionCacheKey);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const cachedData = readCache();
        if (cachedData) {
          setSavedRecipes(cachedData.savedRecipes);
          setWantToTry(cachedData.wantToTry);
          setMyRecipes(cachedData.myRecipes);
          setFolders(cachedData.folders);
          setLoading(false);
          return;
        }

        const [userRecipeData, customRecipeData, folderData] = await Promise.all([
          getUserRecipes(),
          getMyRecipes(),
          getUserFolders(),
        ]);

        const safeUserRecipeData = Array.isArray(userRecipeData) ? userRecipeData : [];
        const safeCustomRecipeData = Array.isArray(customRecipeData) ? customRecipeData : [];
        const safeFolderData = Array.isArray(folderData) ? (folderData as UserFolder[]) : [];
        setMyRecipes(safeCustomRecipeData as CustomRecipe[]);

        const favoriteRecipeRefs = safeUserRecipeData
          .filter((d: UserRecipes) => d.favorite)
          .map((d: UserRecipes) => ({
            recipeId: String(d.recipeId),
            isMyRecipe: Boolean(d.isMyRecipe),
          }))
          .filter((d) => Boolean(d.recipeId));

        const wantToTryRecipeRefs = safeUserRecipeData
          .filter((d: UserRecipes) => d.wantToTry)
          .map((d: UserRecipes) => ({
            recipeId: String(d.recipeId),
            isMyRecipe: Boolean(d.isMyRecipe),
          }))
          .filter((d) => Boolean(d.recipeId));

        const favoriteRecipeId = favoriteRecipeRefs
          .filter((d) => !d.isMyRecipe)
          .map((d) => d.recipeId);

        const wantToTryRecipeId = wantToTryRecipeRefs
          .filter((d) => !d.isMyRecipe)
          .map((d) => d.recipeId);

        const folderSpoonacularIds = safeFolderData
          .flatMap((folder) => (Array.isArray(folder.recipes) ? folder.recipes : []))
          .filter((recipeRef) => !recipeRef.isMyRecipe)
          .map((recipeRef) => recipeRef.recipeId)
          .filter(Boolean);

        const allSpoonacularIds = Array.from(
          new Set([...favoriteRecipeId, ...wantToTryRecipeId, ...folderSpoonacularIds])
        );

        const spoonacularMap = await getSpoonacularRecipesByIds<SpoonacularBulkRecipe>(allSpoonacularIds, process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY || '');

        let fetchedFavoriteRecipes: Recipe[] = [];
        let fetchedWantToTryRecipes: Recipe[] = [];
        let resolvedFolders: FolderWithResolvedRecipes[] = [];

        const myRecipeMap = new Map<string, CustomRecipe>();
        (safeCustomRecipeData as CustomRecipe[]).forEach((recipe) => {
          if (recipe.recipeId) myRecipeMap.set(String(recipe.recipeId), recipe);
          if (recipe.id) myRecipeMap.set(String(recipe.id), recipe);
        });

        fetchedFavoriteRecipes = Array.from(
          new Map(
            favoriteRecipeRefs.map((ref) => [`${ref.isMyRecipe ? 'my' : 'ext'}:${ref.recipeId}`, ref])
          ).values()
        )
          .map((ref) => {
            if (ref.isMyRecipe) {
              const myRecipe = myRecipeMap.get(ref.recipeId);
              if (!myRecipe) return null;
              return {
                id: String(myRecipe.recipeId || myRecipe.id || ''),
                title: myRecipe.name,
                image: myRecipe.imageUrl || '',
                spoonacularScore: 0,
                readyInMinutes: 0,
                isMyRecipe: true,
                ingredients: (myRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
              } as Recipe;
            }

            const spoonRecipe = spoonacularMap.get(String(ref.recipeId));
            if (!spoonRecipe) return null;
            return {
              ...spoonRecipe,
              id: String(spoonRecipe.id),
              isMyRecipe: false,
              ingredients: getSpoonacularIngredientNames(spoonRecipe),
            } as Recipe;
          })
          .filter((recipe): recipe is Recipe => Boolean(recipe));

        fetchedWantToTryRecipes = Array.from(
          new Map(
            wantToTryRecipeRefs.map((ref) => [`${ref.isMyRecipe ? 'my' : 'ext'}:${ref.recipeId}`, ref])
          ).values()
        )
          .map((ref) => {
            if (ref.isMyRecipe) {
              const myRecipe = myRecipeMap.get(ref.recipeId);
              if (!myRecipe) return null;
              return {
                id: String(myRecipe.recipeId || myRecipe.id || ''),
                title: myRecipe.name,
                image: myRecipe.imageUrl || '',
                spoonacularScore: 0,
                readyInMinutes: 0,
                isMyRecipe: true,
                ingredients: (myRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
              } as Recipe;
            }

            const spoonRecipe = spoonacularMap.get(String(ref.recipeId));
            if (!spoonRecipe) return null;
            return {
              ...spoonRecipe,
              id: String(spoonRecipe.id),
              isMyRecipe: false,
              ingredients: getSpoonacularIngredientNames(spoonRecipe),
            } as Recipe;
          })
          .filter((recipe): recipe is Recipe => Boolean(recipe));

        setSavedRecipes(fetchedFavoriteRecipes);
        setWantToTry(fetchedWantToTryRecipes);

        if (safeFolderData.length > 0) {
          resolvedFolders = safeFolderData.map((folder) => {
            const folderRecipeRefs = Array.isArray(folder.recipes) ? folder.recipes : [];
            const resolvedRecipes: ResolvedFolderRecipe[] = folderRecipeRefs
              .map((recipeRef) => {
                if (recipeRef.isMyRecipe) {
                  const myRecipe = myRecipeMap.get(recipeRef.recipeId);
                  if (!myRecipe) return null;
                  return {
                    recipeId: recipeRef.recipeId,
                    title: myRecipe.name,
                    image: myRecipe.imageUrl || '',
                    isMyRecipe: true,
                    ingredients: (myRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
                  } as ResolvedFolderRecipe;
                }

                const spoonRecipe = spoonacularMap.get(String(recipeRef.recipeId));
                if (!spoonRecipe) return null;
                return {
                  recipeId: String(spoonRecipe.id),
                  title: spoonRecipe.title,
                  image: spoonRecipe.image,
                  isMyRecipe: false,
                  ingredients: getSpoonacularIngredientNames(spoonRecipe),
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
            };
          });
        }

        setFolders(resolvedFolders);

        writeCache({
          myRecipes: safeCustomRecipeData as CustomRecipe[],
          savedRecipes: fetchedFavoriteRecipes,
          wantToTry: fetchedWantToTryRecipes,
          folders: resolvedFolders,
        });

        setLoading(false);
      } catch (error) {
        console.error('Error fetching recipe data:', error);
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMyRecipeSavedStatus = async (recipeId: string, recipeType: 'favorite' | 'wantToTry') => {
    const normalizedRecipeId = String(recipeId || '').trim();
    if (!normalizedRecipeId) return;

    const matchingRecipe = myRecipes.find(
      (recipe) => String(recipe.recipeId || recipe.id || '') === normalizedRecipeId
    );
    if (!matchingRecipe) return;

    const mappedRecipe: Recipe = {
      id: normalizedRecipeId,
      title: matchingRecipe.name,
      image: matchingRecipe.imageUrl || '',
      spoonacularScore: 0,
      readyInMinutes: 0,
      isMyRecipe: true,
      ingredients: (matchingRecipe.ingredients || []).map((ingredient) => ingredient.name).filter(Boolean),
    };

    const wasFavorite = savedRecipes.some(
      (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
    );
    const wasWantToTry = wantToTry.some(
      (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
    );

    if (recipeType === 'favorite') {
      setSavedRecipes((prev) => {
        const exists = prev.some(
          (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
        );
        if (exists) {
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        }
        return [mappedRecipe, ...prev];
      });
    } else {
      setWantToTry((prev) => {
        const exists = prev.some(
          (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
        );
        if (exists) {
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        }
        return [mappedRecipe, ...prev];
      });
    }

    try {
      await addRecipeToUser(normalizedRecipeId, recipeType, undefined, { isMyRecipe: true });
    } catch (error) {
      if (recipeType === 'favorite') {
        setSavedRecipes((prev) => {
          const exists = prev.some(
            (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
          );
          if (wasFavorite) {
            return exists ? prev : [mappedRecipe, ...prev];
          }
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        });
      } else {
        setWantToTry((prev) => {
          const exists = prev.some(
            (recipe) => String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe)
          );
          if (wasWantToTry) {
            return exists ? prev : [mappedRecipe, ...prev];
          }
          return prev.filter(
            (recipe) => !(String(recipe.id) === normalizedRecipeId && Boolean(recipe.isMyRecipe))
          );
        });
      }
      console.error(`Error updating my recipe ${recipeType}:`, error);
      alert('Could not update recipe status. Please try again.');
    }
  };

  const openEditModal = (recipe: CustomRecipe) => {
    const currentRecipeId = recipe.recipeId || recipe.id || '';
    setEditRecipeId(currentRecipeId);
    setEditTitle(recipe.name || '');
    setEditImageUrl(recipe.imageUrl || '');
    setEditIngredients(
      Array.isArray(recipe.ingredients)
        ? recipe.ingredients.map((ingredient) => ({
            name: ingredient.name,
            quantity: Number(ingredient.quantity) || 0,
            measurement: ingredient.measurement || 'cups',
          }))
        : []
    );
    setEditSteps(Array.isArray(recipe.steps) ? [...recipe.steps] : []);
    setIngredientNameInput('');
    setIngredientQuantityInput('');
    setIngredientMeasurementInput('cups');
    setStepInput('');
    setIsEditOpen(true);
  };

  const closeEditModal = () => {
    if (isSavingEdit) return;
    setIsEditOpen(false);
  };

  const handleEditImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setEditImageUrl((reader.result as string) || '');
    };
    reader.readAsDataURL(file);
  };

  const addEditIngredient = () => {
    const parsedQuantity = parseQuantityInput(ingredientQuantityInput);
    if (!ingredientNameInput.trim() || parsedQuantity === null) {
      alert('Please fill in ingredient name and a valid quantity (e.g. 0.25 or 1/4)');
      return;
    }

    setEditIngredients((prev) => [
      ...prev,
      {
        name: ingredientNameInput.trim(),
        quantity: parsedQuantity,
        measurement: ingredientMeasurementInput,
      },
    ]);
    setIngredientNameInput('');
    setIngredientQuantityInput('');
    setIngredientMeasurementInput('cups');
  };

  const removeEditIngredient = (index: number) => {
    setEditIngredients((prev) => prev.filter((_ingredient, i) => i !== index));
  };

  const addEditStep = () => {
    if (!stepInput.trim()) return;
    setEditSteps((prev) => [...prev, stepInput.trim()]);
    setStepInput('');
  };

  const removeEditStep = (index: number) => {
    setEditSteps((prev) => prev.filter((_step, i) => i !== index));
  };

  const handleSaveEdit = async () => {
    if (!editRecipeId) return;

    setIsSavingEdit(true);
    try {
      const payload = {
        name: editTitle.trim(),
        imageUrl: editImageUrl,
        ingredients: editIngredients,
        steps: editSteps,
      };

      await updateMyRecipe(editRecipeId, payload);

      const updatedSavedRecipes = savedRecipes.map((recipe) =>
        recipe.isMyRecipe && String(recipe.id) === editRecipeId
          ? {
              ...recipe,
              title: payload.name,
              image: payload.imageUrl,
            }
          : recipe
      );
      const updatedWantToTry = wantToTry.map((recipe) =>
        recipe.isMyRecipe && String(recipe.id) === editRecipeId
          ? {
              ...recipe,
              title: payload.name,
              image: payload.imageUrl,
            }
          : recipe
      );

      setSavedRecipes(updatedSavedRecipes);
      setWantToTry(updatedWantToTry);

      setMyRecipes((prev) => {
        const nextRecipes = prev.map((recipe) => {
          const currentRecipeId = recipe.recipeId || recipe.id;
          if (currentRecipeId !== editRecipeId) return recipe;
          return {
            ...recipe,
            ...payload,
          };
        });

        writeCache({
          myRecipes: nextRecipes,
          savedRecipes: updatedSavedRecipes,
          wantToTry: updatedWantToTry,
          folders: folders.map((folder) => ({
            ...folder,
            resolvedRecipes: folder.resolvedRecipes.map((folderRecipe) =>
              folderRecipe.isMyRecipe && folderRecipe.recipeId === editRecipeId
                ? {
                    ...folderRecipe,
                    title: payload.name,
                    image: payload.imageUrl,
                  }
                : folderRecipe
            ),
          })),
        });

        setFolders((prevFolders) =>
          prevFolders.map((folder) => ({
            ...folder,
            resolvedRecipes: folder.resolvedRecipes.map((folderRecipe) =>
              folderRecipe.isMyRecipe && folderRecipe.recipeId === editRecipeId
                ? {
                    ...folderRecipe,
                    title: payload.name,
                    image: payload.imageUrl,
                  }
                : folderRecipe
            ),
          }))
        );

        return nextRecipes;
      });

      setIsEditOpen(false);
    } catch (error) {
      console.error('Error updating recipe:', error);
      alert('Could not update recipe. Please try again.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openDeleteModal = (recipe: CustomRecipe) => {
    setRecipePendingDelete(recipe);
    setIsDeleteOpen(true);
  };

  const closeDeleteModal = () => {
    if (deletingRecipeId) return;
    setIsDeleteOpen(false);
    setRecipePendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    const currentRecipeId = recipePendingDelete?.recipeId || recipePendingDelete?.id;
    if (!currentRecipeId) return;

    setDeletingRecipeId(currentRecipeId);
    try {
      await deleteMyRecipe(currentRecipeId);
      const nextSavedRecipes = savedRecipes.filter(
        (recipe) => !(recipe.isMyRecipe && String(recipe.id) === String(currentRecipeId))
      );
      const nextWantToTry = wantToTry.filter(
        (recipe) => !(recipe.isMyRecipe && String(recipe.id) === String(currentRecipeId))
      );

      setSavedRecipes(nextSavedRecipes);
      setWantToTry(nextWantToTry);

      setMyRecipes((prev) => {
        const nextRecipes = prev.filter((item) => (item.recipeId || item.id) !== currentRecipeId);
        writeCache({
          myRecipes: nextRecipes,
          savedRecipes: nextSavedRecipes,
          wantToTry: nextWantToTry,
          folders: folders.map((folder) => ({
            ...folder,
            resolvedRecipes: folder.resolvedRecipes.filter(
              (folderRecipe) => !(folderRecipe.isMyRecipe && folderRecipe.recipeId === currentRecipeId)
            ),
          })),
        });

        setFolders((prevFolders) =>
          prevFolders.map((folder) => ({
            ...folder,
            resolvedRecipes: folder.resolvedRecipes.filter(
              (folderRecipe) => !(folderRecipe.isMyRecipe && folderRecipe.recipeId === currentRecipeId)
            ),
          }))
        );

        return nextRecipes;
      });
      setIsDeleteOpen(false);
      setRecipePendingDelete(null);
    } catch (error) {
      console.error('Error deleting recipe:', error);
      alert('Could not delete recipe. Please try again.');
    } finally {
      setDeletingRecipeId(null);
    }
  };

  const openFolderEditModal = (folder: FolderWithResolvedRecipes) => {
    setFolderPendingAction(folder);
    setFolderNameInput(folder.name);
    setIsFolderEditOpen(true);
  };

  const closeFolderEditModal = () => {
    if (isSavingFolderEdit) return;
    setIsFolderEditOpen(false);
    setFolderPendingAction(null);
    setFolderNameInput('');
  };

  const handleConfirmFolderEdit = async () => {
    if (!folderPendingAction?.id) return;

    const nextName = folderNameInput.trim();
    if (!nextName || nextName === folderPendingAction.name) {
      closeFolderEditModal();
      return;
    }

    setIsSavingFolderEdit(true);
    try {
      await updateUserFolderName(folderPendingAction.id, nextName);
      setFolders((prev) => {
        const nextFolders = prev.map((item) =>
          item.id === folderPendingAction.id ? { ...item, name: nextName } : item
        );
        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });
        return nextFolders;
      });
      setIsFolderEditOpen(false);
      setFolderPendingAction(null);
      setFolderNameInput('');
    } catch (error) {
      console.error('Error renaming folder:', error);
      alert('Could not rename folder. Please try again.');
    } finally {
      setIsSavingFolderEdit(false);
    }
  };

  const openFolderDeleteModal = (folder: FolderWithResolvedRecipes) => {
    setFolderPendingAction(folder);
    setIsFolderDeleteOpen(true);
  };

  const closeFolderDeleteModal = () => {
    if (isDeletingFolder) return;
    setIsFolderDeleteOpen(false);
    setFolderPendingAction(null);
  };

  const handleConfirmFolderDelete = async () => {
    if (!folderPendingAction?.id) return;

    setIsDeletingFolder(true);
    try {
      await deleteUserFolder(folderPendingAction.id);
      setFolders((prev) => {
        const nextFolders = prev.filter((item) => item.id !== folderPendingAction.id);
        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });
        return nextFolders;
      });
      setIsFolderDeleteOpen(false);
      setFolderPendingAction(null);
    } catch (error) {
      console.error('Error deleting folder:', error);
      alert('Could not delete folder. Please try again.');
    } finally {
      setIsDeletingFolder(false);
    }
  };

  const closeCreateFolderModal = () => {
    if (isCreatingFolder) return;
    setIsCreateFolderOpen(false);
    setNewFolderName('');
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;

    setIsCreatingFolder(true);
    try {
      const createdFolder = await createUserFolder(name);
      const nextFolder: FolderWithResolvedRecipes = {
        id: createdFolder.id,
        name: createdFolder.name,
        userId: createdFolder.userId,
        recipes: [],
        resolvedRecipes: [],
        order: createdFolder.order,
      };

      setFolders((prev) => {
        const nextFolders = [...prev, nextFolder];
        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });
        return nextFolders;
      });

      setIsCreateFolderOpen(false);
      setNewFolderName('');
    } catch (error) {
      console.error('Error creating folder:', error);
      alert('Could not create folder. Please try again.');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const openRecipeFolderModal = (recipeId: string) => {
    setFolderTargetRecipeId(recipeId);
    setIsRecipeFolderModalOpen(true);
  };

  const closeRecipeFolderModal = () => {
    if (savingRecipeFolderId) return;
    setIsRecipeFolderModalOpen(false);
    setFolderTargetRecipeId('');
  };

  const handleSaveMyRecipeToFolder = async (folderId?: string) => {
    if (!folderId || !folderTargetRecipeId) return;

    setSavingRecipeFolderId(folderId);
    try {
      const result = await addRecipeToFolder(folderId, { recipeId: folderTargetRecipeId, isMyRecipe: true });

      if (result?.alreadyExists) {
        alert('Recipe is already in this folder.');
        return;
      }

      const recipeToAdd = myRecipes.find(
        (recipe) => recipe.recipeId === folderTargetRecipeId || recipe.id === folderTargetRecipeId
      );

      if (recipeToAdd) {
        setFolders((prev) => {
          const nextFolders = prev.map((folder) => {
            if (folder.id !== folderId) return folder;
            return {
              ...folder,
              recipes: [...folder.recipes, { recipeId: folderTargetRecipeId, isMyRecipe: true }],
              resolvedRecipes: [
                ...folder.resolvedRecipes,
                {
                  recipeId: folderTargetRecipeId,
                  title: recipeToAdd.name,
                  image: recipeToAdd.imageUrl || '',
                  isMyRecipe: true,
                },
              ],
            };
          });

          writeCache({
            myRecipes,
            savedRecipes,
            wantToTry,
            folders: nextFolders,
          });

          return nextFolders;
        });
      }

      setIsRecipeFolderModalOpen(false);
      setFolderTargetRecipeId('');
    } catch (error) {
      console.error('Error saving recipe to folder:', error);
      alert('Could not save recipe to folder. Please try again.');
    } finally {
      setSavingRecipeFolderId(null);
    }
  };

  const handleRemoveFolderRecipe = async (folder: FolderWithResolvedRecipes, recipe: ResolvedFolderRecipe) => {
    if (!folder.id) return;

    const itemKey = `${folder.id}:${recipe.recipeId}:${recipe.isMyRecipe ? 'mine' : 'ext'}`;
    setRemovingFolderRecipeKey(itemKey);
    try {
      await removeRecipeFromFolder(folder.id, { recipeId: recipe.recipeId, isMyRecipe: recipe.isMyRecipe });

      setFolders((prev) => {
        const nextFolders = prev.map((item) => {
          if (item.id !== folder.id) return item;

          return {
            ...item,
            recipes: item.recipes.filter(
              (folderRecipeRef) =>
                !(folderRecipeRef.recipeId === recipe.recipeId && folderRecipeRef.isMyRecipe === recipe.isMyRecipe)
            ),
            resolvedRecipes: item.resolvedRecipes.filter(
              (folderRecipe) =>
                !(folderRecipe.recipeId === recipe.recipeId && folderRecipe.isMyRecipe === recipe.isMyRecipe)
            ),
          };
        });

        writeCache({
          myRecipes,
          savedRecipes,
          wantToTry,
          folders: nextFolders,
        });

        return nextFolders;
      });
    } catch (error) {
      console.error('Error removing recipe from folder:', error);
      alert('Could not remove recipe from folder. Please try again.');
    } finally {
      setRemovingFolderRecipeKey(null);
    }
  };

  return {
    savedRecipes,
    wantToTry,
    myRecipes,
    folders,
    loading,
    isEditOpen,
    isSavingEdit,
    deletingRecipeId,
    isDeleteOpen,
    recipePendingDelete,
    isFolderEditOpen,
    isFolderDeleteOpen,
    folderPendingAction,
    folderNameInput,
    isSavingFolderEdit,
    isDeletingFolder,
    isCreateFolderOpen,
    newFolderName,
    isCreatingFolder,
    isRecipeFolderModalOpen,
    folderTargetRecipeId,
    savingRecipeFolderId,
    removingFolderRecipeKey,
    expandedPanel,
    folderSearch,
    recipeSearch,
    setRecipeSearch,
    folderSort,
    editRecipeId,
    editTitle,
    editImageUrl,
    editIngredients,
    editSteps,
    ingredientNameInput,
    ingredientQuantityInput,
    ingredientMeasurementInput,
    stepInput,
    visibleFolders,
    activeSection,
    activeFolder,
    setFolderSearch,
    setFolderSort,
    setExpandedPanelWithCache,
    setIsCreateFolderOpen,
    openEditModal,
    closeEditModal,
    handleEditImageChange,
    setEditTitle,
    setIngredientNameInput,
    setIngredientQuantityInput,
    setIngredientMeasurementInput,
    setStepInput,
    addEditIngredient,
    removeEditIngredient,
    addEditStep,
    removeEditStep,
    handleSaveEdit,
    openDeleteModal,
    closeDeleteModal,
    handleConfirmDelete,
    openFolderEditModal,
    closeFolderEditModal,
    setFolderNameInput,
    handleConfirmFolderEdit,
    openFolderDeleteModal,
    closeFolderDeleteModal,
    handleConfirmFolderDelete,
    closeCreateFolderModal,
    setNewFolderName,
    handleCreateFolder,
    openRecipeFolderModal,
    closeRecipeFolderModal,
    toggleMyRecipeSavedStatus,
    handleSaveMyRecipeToFolder,
    handleRemoveFolderRecipe,
    reorderFolders,
  };
}