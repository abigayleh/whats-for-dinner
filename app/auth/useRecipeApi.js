'use client';

import { useQueryClient } from '@tanstack/react-query';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { fetchDocsForFamily } from './familyData';

export function useRecipeApi(getFamilyUserIdsForCurrentUser) {
  const queryClient = useQueryClient();

  const invalidateUserRecipeQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['userRecipes'] }),
      queryClient.invalidateQueries({ queryKey: ['userRecipeById'] }),
    ]);
  };

  const invalidateFolderQueries = async () => {
    await queryClient.invalidateQueries({ queryKey: ['userFolders'] });
  };

  const invalidateMyRecipeQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['myRecipes'] }),
      queryClient.invalidateQueries({ queryKey: ['myRecipeById'] }),
    ]);
  };

  const isUserRecipeDataEmpty = (data) =>
    !data.favorite && !data.wantToTry && !data.rating && !String(data.notes || '').trim();

  const resolveFamilyUserIds = async (currentUserId) => {
    const familyUserIds = await getFamilyUserIdsForCurrentUser();
    return Array.from(
      new Set(
        [currentUserId, ...(Array.isArray(familyUserIds) ? familyUserIds : [])]
          .map((id) => String(id || '').trim())
          .filter((id) => id.length > 0)
      )
    );
  };

  const addRecipeToUser = async (recipeId, recipeType, ratingValue, options = {}) => {
    const user = auth.currentUser;
    const { isMyRecipe = false } = options;

    if (user) {
      try {
        const userId = user.uid;
        const normalizedRecipeId = String(recipeId);
        const docId = `${userId}_${isMyRecipe ? `my_${normalizedRecipeId}` : normalizedRecipeId}`;
        const recipeRef = doc(db, 'userRecipes', docId);

        const recipeSnap = await getDoc(recipeRef);
        let existingData = { favorite: false, wantToTry: false, rating: null, isMyRecipe: Boolean(isMyRecipe) };

        if (recipeSnap.exists()) {
          existingData = recipeSnap.data();
        }
        const nextFavorite = recipeType === 'favorite' ? !existingData.favorite : existingData.favorite;
        const nextWantToTry = recipeType === 'wantToTry' ? !existingData.wantToTry : existingData.wantToTry;

        // setDoc below replaces the whole document (no merge), so fields not tied to this
        // toggle (notes, list order) must be carried forward explicitly or they'd be lost.
        const updatedData = {
          userId,
          recipeId: normalizedRecipeId,
          favorite: nextFavorite,
          wantToTry: nextWantToTry,
          rating: recipeType === 'rating' ? ratingValue : existingData.rating,
          isMyRecipe: Boolean(isMyRecipe),
          notes: existingData.notes ?? null,
          favoriteOrder: nextFavorite ? existingData.favoriteOrder ?? Date.now() : existingData.favoriteOrder ?? null,
          wantToTryOrder: nextWantToTry ? existingData.wantToTryOrder ?? Date.now() : existingData.wantToTryOrder ?? null,
        };

        // Once nothing (favorite/wantToTry/rating/notes) is left to represent, drop the doc
        // instead of leaving an empty husk behind every time something gets unselected.
        if (isUserRecipeDataEmpty(updatedData)) {
          await deleteDoc(recipeRef);
        } else {
          await setDoc(recipeRef, updatedData);
        }
        await invalidateUserRecipeQueries();
      } catch (error) {
        // Rethrow so callers can roll back their optimistic UI.
        console.error('Error adding recipe:', error);
        throw error;
      }
    } else {
      console.error('User not authenticated');
    }
  };

  const getUserRecipeById = async (recipeId, options = {}) => {
    const user = auth.currentUser;
    const { isMyRecipe = false } = options;

    if (user) {
      try {
        const normalizedRecipeId = String(recipeId);
        return await queryClient.fetchQuery({
          queryKey: ['userRecipeById', { userId: user.uid, recipeId: normalizedRecipeId, isMyRecipe: Boolean(isMyRecipe) }],
          queryFn: async () => {
            const docId = `${user.uid}_${isMyRecipe ? `my_${normalizedRecipeId}` : normalizedRecipeId}`;
            const userRecipeRef = doc(db, 'userRecipes', docId);
            const docSnap = await getDoc(userRecipeRef);
            return docSnap.exists() ? docSnap.data() : null;
          },
          staleTime: 60 * 1000,
        });
      } catch (error) {
        console.error('Error retrieving document:', error);
        return null;
      }
    } else {
      console.error('No user is logged in.');
      return null;
    }
  };

  const getUserRecipes = async () => {
    const user = auth.currentUser;
    if (user) {
      try {
        const familyUserIds = await resolveFamilyUserIds(user.uid);
        return await queryClient.fetchQuery({
          queryKey: ['userRecipes', { userId: user.uid, familyUserIds }],
          queryFn: () => fetchDocsForFamily(db, 'userRecipes', familyUserIds),
          staleTime: 60 * 1000,
        });
      } catch (error) {
        console.error('Error retrieving user recipes:', error);
        return [];
      }
    } else {
      console.error('No user is logged in.');
      return null;
    }
  };

  const getUserFolders = async () => {
    const user = auth.currentUser;

    if (user) {
      try {
        const familyUserIds = await resolveFamilyUserIds(user.uid);
        return await queryClient.fetchQuery({
          queryKey: ['userFolders', { userId: user.uid, familyUserIds }],
          queryFn: () => fetchDocsForFamily(db, 'folders', familyUserIds),
          staleTime: 60 * 1000,
        });
      } catch (error) {
        console.error('Error getting user folders:', error);
        return [];
      }
    } else {
      console.error('User not authenticated');
      return [];
    }
  };

  const updateUserFolderName = async (folderId, name) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const folderRef = doc(db, 'folders', folderId);
        await setDoc(folderRef, { name, userId: user.uid }, { merge: true });
        await invalidateFolderQueries();
      } catch (error) {
        console.error('Error updating folder name:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const createUserFolder = async (name, parentId) => {
    const user = auth.currentUser;

    if (user) {
      try {
        // Folders nest exactly one level. Enforced here rather than in the UI so the rule holds
        // at the layer that actually writes Firestore.
        if (parentId) {
          const parentSnap = await getDoc(doc(db, 'folders', parentId));
          if (!parentSnap.exists()) throw new Error('Parent folder not found');
          if (parentSnap.data().parentId) throw new Error('Folders can only nest one level deep');
        }

        const foldersRef = collection(db, 'folders');
        const newFolder = {
          name,
          recipes: [],
          userId: user.uid,
          order: Date.now(),
          // Firestore rejects undefined, so only write parentId when this is a subfolder.
          ...(parentId ? { parentId } : {}),
        };

        const folderDocRef = await addDoc(foldersRef, newFolder);
        await invalidateFolderQueries();
        return { id: folderDocRef.id, ...newFolder };
      } catch (error) {
        console.error('Error creating folder:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const reorderUserFolders = async (orderedFolderIds) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const batch = writeBatch(db);
        orderedFolderIds.forEach((folderId, index) => {
          if (!folderId) return;
          batch.set(doc(db, 'folders', folderId), { order: index }, { merge: true });
        });
        await batch.commit();
        await invalidateFolderQueries();
      } catch (error) {
        console.error('Error reordering folders:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  // Deletes the folder and any subfolders nested under it, so a delete can't orphan children.
  // Returns every deleted id so callers can drop them from local state in one pass.
  const deleteUserFolder = async (folderId) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const childSnap = await getDocs(
          query(collection(db, 'folders'), where('parentId', '==', folderId))
        );
        const childIds = childSnap.docs.map((childDoc) => childDoc.id);

        const batch = writeBatch(db);
        batch.delete(doc(db, 'folders', folderId));
        childIds.forEach((childId) => batch.delete(doc(db, 'folders', childId)));
        await batch.commit();

        await invalidateFolderQueries();
        return [folderId, ...childIds];
      } catch (error) {
        console.error('Error deleting folder:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const addRecipeToFolder = async (folderId, recipeRef) => {
    const user = auth.currentUser;

    if (user) {
      try {
        console.log('[addRecipeToFolder] 1/5 start', { folderId, recipeRef, uid: user.uid });
        const folderRef = doc(db, 'folders', folderId);
        const folderSnap = await getDoc(folderRef);
        console.log('[addRecipeToFolder] 2/5 getDoc resolved', { exists: folderSnap.exists() });

        if (!folderSnap.exists()) {
          throw new Error('Folder not found');
        }

        const folderData = folderSnap.data();
        const existingRecipes = Array.isArray(folderData.recipes) ? folderData.recipes : [];

        const targetRecipeId = String(recipeRef.recipeId);
        const targetIsMyRecipe = Boolean(recipeRef.isMyRecipe);
        const alreadyExists = existingRecipes.some(
          (existingRef) =>
            String(existingRef.recipeId) === targetRecipeId && Boolean(existingRef.isMyRecipe) === targetIsMyRecipe
        );

        if (alreadyExists) {
          console.log('[addRecipeToFolder] 3/5 already in folder, returning early');
          return { alreadyExists: true };
        }

        console.log('[addRecipeToFolder] 3/5 calling setDoc', { existingCount: existingRecipes.length });
        await setDoc(
          folderRef,
          {
            recipes: [...existingRecipes, { recipeId: targetRecipeId, isMyRecipe: targetIsMyRecipe }],
            userId: user.uid,
          },
          { merge: true }
        );
        console.log('[addRecipeToFolder] 4/5 setDoc resolved, invalidating');

        await invalidateFolderQueries();
        console.log('[addRecipeToFolder] 5/5 done');

        return { alreadyExists: false };
      } catch (error) {
        console.error('Error adding recipe to folder:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const removeRecipeFromFolder = async (folderId, recipeRef) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const folderRef = doc(db, 'folders', folderId);
        const folderSnap = await getDoc(folderRef);

        if (!folderSnap.exists()) {
          throw new Error('Folder not found');
        }

        const folderData = folderSnap.data();
        const existingRecipes = Array.isArray(folderData.recipes) ? folderData.recipes : [];
        // Normalize both sides before comparing — a strict === here previously meant a stray
        // type mismatch (e.g. recipeId as a number vs. a string) would silently match nothing,
        // so the write would "succeed" while leaving the array untouched.
        const targetRecipeId = String(recipeRef.recipeId);
        const targetIsMyRecipe = Boolean(recipeRef.isMyRecipe);
        const nextRecipes = existingRecipes.filter(
          (existingRef) =>
            !(String(existingRef.recipeId) === targetRecipeId && Boolean(existingRef.isMyRecipe) === targetIsMyRecipe)
        );

        if (nextRecipes.length === existingRecipes.length) {
          console.warn('removeRecipeFromFolder: no matching recipe found in folder', folderId, recipeRef);
        }

        await setDoc(
          folderRef,
          {
            recipes: nextRecipes,
            userId: user.uid,
          },
          { merge: true }
        );

        await invalidateFolderQueries();
      } catch (error) {
        console.error('Error removing recipe from folder:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const reorderFolderRecipes = async (folderId, orderedRecipeRefs) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const folderRef = doc(db, 'folders', folderId);
        await setDoc(folderRef, { recipes: orderedRecipeRefs }, { merge: true });
        await invalidateFolderQueries();
      } catch (error) {
        console.error('Error reordering folder recipes:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const reorderMyRecipes = async (orderedRecipeDocIds) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const batch = writeBatch(db);
        orderedRecipeDocIds.forEach((docId, index) => {
          if (!docId) return;
          batch.set(doc(db, 'recipes', docId), { order: index }, { merge: true });
        });
        await batch.commit();
        await invalidateMyRecipeQueries();
      } catch (error) {
        console.error('Error reordering my recipes:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const reorderFavoriteRecipes = async (orderedUserRecipeDocIds) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const batch = writeBatch(db);
        orderedUserRecipeDocIds.forEach((docId, index) => {
          if (!docId) return;
          batch.set(doc(db, 'userRecipes', docId), { favoriteOrder: index }, { merge: true });
        });
        await batch.commit();
        await invalidateUserRecipeQueries();
      } catch (error) {
        console.error('Error reordering favorite recipes:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const reorderWantToTryRecipes = async (orderedUserRecipeDocIds) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const batch = writeBatch(db);
        orderedUserRecipeDocIds.forEach((docId, index) => {
          if (!docId) return;
          batch.set(doc(db, 'userRecipes', docId), { wantToTryOrder: index }, { merge: true });
        });
        await batch.commit();
        await invalidateUserRecipeQueries();
      } catch (error) {
        console.error('Error reordering want-to-try recipes:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const updateRecipeNotes = async (recipeId, notes, options = {}) => {
    const user = auth.currentUser;
    const { isMyRecipe = false } = options;

    if (user) {
      try {
        const userId = user.uid;
        const normalizedRecipeId = String(recipeId);
        const docId = `${userId}_${isMyRecipe ? `my_${normalizedRecipeId}` : normalizedRecipeId}`;
        const recipeRef = doc(db, 'userRecipes', docId);

        const recipeSnap = await getDoc(recipeRef);
        const existingData = recipeSnap.exists()
          ? recipeSnap.data()
          : { favorite: false, wantToTry: false, rating: null };

        const updatedData = {
          userId,
          recipeId: normalizedRecipeId,
          isMyRecipe: Boolean(isMyRecipe),
          favorite: Boolean(existingData.favorite),
          wantToTry: Boolean(existingData.wantToTry),
          rating: existingData.rating ?? null,
          notes,
        };

        // Clearing the notes on a doc that isn't favorited/wantToTry'd/rated leaves nothing
        // worth keeping — drop it instead of leaving an empty husk behind.
        if (isUserRecipeDataEmpty(updatedData)) {
          await deleteDoc(recipeRef);
        } else {
          await setDoc(recipeRef, updatedData, { merge: true });
        }

        await invalidateUserRecipeQueries();
      } catch (error) {
        console.error('Error updating recipe notes:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const getMyRecipes = async () => {
    const user = auth.currentUser;

    if (user) {
      try {
        const familyUserIds = await resolveFamilyUserIds(user.uid);
        return await queryClient.fetchQuery({
          queryKey: ['myRecipes', { userId: user.uid, familyUserIds }],
          queryFn: () => fetchDocsForFamily(db, 'recipes', familyUserIds),
          staleTime: 60 * 1000,
        });
      } catch (error) {
        console.error('Error getting custom recipes:', error);
        return [];
      }
    } else {
      console.error('User not authenticated');
      return [];
    }
  };

  const getMyRecipeById = async (recipeId) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const normalizedRecipeId = String(recipeId || '').trim();
        const familyUserIds = await resolveFamilyUserIds(user.uid);

        return await queryClient.fetchQuery({
          queryKey: ['myRecipeById', { userId: user.uid, recipeId: normalizedRecipeId, familyUserIds }],
          queryFn: async () => {
            for (const familyUserId of familyUserIds) {
              const docId = `${familyUserId}_${normalizedRecipeId}`;
              const recipeRef = doc(db, 'recipes', docId);
              const recipeSnap = await getDoc(recipeRef);

              if (recipeSnap.exists()) {
                return { id: recipeSnap.id, ...recipeSnap.data() };
              }
            }

            const recipesRef = collection(db, 'recipes');
            const q = query(recipesRef, where('recipeId', '==', normalizedRecipeId));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
              for (const recipeDoc of querySnapshot.docs) {
                const recipeData = recipeDoc.data();
                if (familyUserIds.includes(recipeData.userId)) {
                  return { id: recipeDoc.id, ...recipeData };
                }
              }
            }

            return null;
          },
          staleTime: 60 * 1000,
        });
      } catch (error) {
        console.error('Error getting custom recipe by id:', error);
        return null;
      }
    } else {
      console.error('User not authenticated');
      return null;
    }
  };

  const addMyRecipe = async (recipeData) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const userId = user.uid;
        const recipeId = recipeData.recipeId || `${Date.now()}`;
        const docId = `${userId}_${recipeId}`;
        const recipeRef = doc(db, 'recipes', docId);
        const parsedServings = Number(recipeData?.servings);
        const servings = Number.isFinite(parsedServings) ? Math.max(1, Math.floor(parsedServings)) : 2;
        // Null, not undefined — Firestore rejects undefined, and this merges.
        const parsedCookTime = Number(recipeData?.cookTime);
        const cookTime = Number.isFinite(parsedCookTime) && parsedCookTime > 0 ? Math.round(parsedCookTime) : null;

        await setDoc(recipeRef, {
          ...recipeData,
          servings,
          cookTime,
          recipeId,
          userId,
          order: recipeData.order ?? Date.now(),
        }, { merge: true });

        await Promise.all([
          invalidateMyRecipeQueries(),
          invalidateUserRecipeQueries(),
          invalidateFolderQueries(),
        ]);

        return { id: docId, recipeId };
      } catch (error) {
        console.error('Error adding custom recipe:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const convertSpoonacularToMyRecipe = async (spoonacularRecipeId, recipeData) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const userId = user.uid;
        const normalizedOldId = String(spoonacularRecipeId);

        const { id: newDocId, recipeId: newRecipeId } = await addMyRecipe(recipeData);

        // Carry forward favorite/wantToTry/rating/notes from the Spoonacular-based save, if any,
        // onto the new custom recipe's userRecipes doc, then drop the old one.
        const oldUserRecipeRef = doc(db, 'userRecipes', `${userId}_${normalizedOldId}`);
        const oldUserRecipeSnap = await getDoc(oldUserRecipeRef);
        if (oldUserRecipeSnap.exists()) {
          const oldData = oldUserRecipeSnap.data();
          const newUserRecipeRef = doc(db, 'userRecipes', `${userId}_my_${newRecipeId}`);
          await setDoc(newUserRecipeRef, {
            userId,
            recipeId: newRecipeId,
            isMyRecipe: true,
            favorite: Boolean(oldData.favorite),
            wantToTry: Boolean(oldData.wantToTry),
            rating: oldData.rating ?? null,
            notes: oldData.notes ?? null,
            favoriteOrder: oldData.favoriteOrder ?? null,
            wantToTryOrder: oldData.wantToTryOrder ?? null,
          });
          await deleteDoc(oldUserRecipeRef);
        }

        // Point any of this user's folders that reference the Spoonacular recipe at the new copy.
        const foldersRef = collection(db, 'folders');
        const folderSnapshot = await getDocs(query(foldersRef, where('userId', '==', userId)));
        const batch = writeBatch(db);
        let batchHasWrites = false;
        folderSnapshot.forEach((folderDoc) => {
          const folderData = folderDoc.data();
          const existingRecipes = Array.isArray(folderData.recipes) ? folderData.recipes : [];
          const matchIndex = existingRecipes.findIndex(
            (ref) => !ref.isMyRecipe && String(ref.recipeId) === normalizedOldId
          );
          if (matchIndex === -1) return;

          const nextRecipes = existingRecipes.map((ref, index) =>
            index === matchIndex ? { recipeId: newRecipeId, isMyRecipe: true } : ref
          );
          batch.set(folderDoc.ref, { recipes: nextRecipes }, { merge: true });
          batchHasWrites = true;
        });
        if (batchHasWrites) {
          await batch.commit();
        }

        await Promise.all([
          invalidateMyRecipeQueries(),
          invalidateUserRecipeQueries(),
          invalidateFolderQueries(),
        ]);

        return { id: newDocId, recipeId: newRecipeId };
      } catch (error) {
        console.error('Error converting Spoonacular recipe to my recipe:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const updateMyRecipe = async (recipeId, recipeData) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const userId = user.uid;
        const docId = `${userId}_${recipeId}`;
        const recipeRef = doc(db, 'recipes', docId);

        await setDoc(recipeRef, {
          ...recipeData,
          recipeId,
          userId,
        }, { merge: true });

        await Promise.all([
          invalidateMyRecipeQueries(),
          invalidateUserRecipeQueries(),
          invalidateFolderQueries(),
        ]);

        return { id: docId, recipeId };
      } catch (error) {
        console.error('Error updating custom recipe:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const deleteMyRecipe = async (recipeId) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const userId = user.uid;
        const docId = `${userId}_${recipeId}`;
        const recipeRef = doc(db, 'recipes', docId);

        await deleteDoc(recipeRef);
        await Promise.all([
          invalidateMyRecipeQueries(),
          invalidateUserRecipeQueries(),
          invalidateFolderQueries(),
        ]);
      } catch (error) {
        console.error('Error deleting custom recipe:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  return {
    addRecipeToUser,
    getUserRecipeById,
    getUserRecipes,
    getUserFolders,
    updateUserFolderName,
    createUserFolder,
    deleteUserFolder,
    reorderUserFolders,
    addRecipeToFolder,
    removeRecipeFromFolder,
    reorderFolderRecipes,
    reorderMyRecipes,
    reorderFavoriteRecipes,
    reorderWantToTryRecipes,
    updateRecipeNotes,
    getMyRecipes,
    getMyRecipeById,
    addMyRecipe,
    convertSpoonacularToMyRecipe,
    updateMyRecipe,
    deleteMyRecipe,
  };
}
