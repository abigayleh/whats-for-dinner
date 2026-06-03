'use client';

import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

export function useRecipeApi(getFamilyUserIdsForCurrentUser) {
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
        const updatedData = {
          userId,
          recipeId: normalizedRecipeId,
          favorite: recipeType === 'favorite' ? !existingData.favorite : existingData.favorite,
          wantToTry: recipeType === 'wantToTry' ? !existingData.wantToTry : existingData.wantToTry,
          rating: recipeType === 'rating' ? ratingValue : existingData.rating,
          isMyRecipe: Boolean(isMyRecipe),
        };

        await setDoc(recipeRef, updatedData);
      } catch (error) {
        console.error('Error adding recipe:', error);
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
        const docId = `${user.uid}_${isMyRecipe ? `my_${normalizedRecipeId}` : normalizedRecipeId}`;
        const userRecipeRef = doc(db, 'userRecipes', docId);
        const docSnap = await getDoc(userRecipeRef);

        if (docSnap.exists()) {
          return docSnap.data();
        }
        return null;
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
        const familyUserIds = await getFamilyUserIdsForCurrentUser();
        const userRecipesRef = collection(db, 'userRecipes');
        const snapshots = await Promise.all(
          familyUserIds.map((familyUserId) =>
            getDocs(query(userRecipesRef, where('userId', '==', familyUserId)))
          )
        );

        const recipes = [];
        snapshots.forEach((querySnapshot) => {
          querySnapshot.forEach((snapshotDoc) => {
            recipes.push({ id: snapshotDoc.id, ...snapshotDoc.data() });
          });
        });

        return recipes;
      } catch (error) {
        console.error('Error retrieving user recipes:', error);
        return [];
      }
    } else {
      console.error('No user is logged in.');
      return null;
    }
  };

  const getUserMealPlans = async () => {
    const user = auth.currentUser;

    if (user) {
      try {
        const userId = user.uid;
        const userMealPlansRef = collection(db, 'userMealPlans');
        const q = query(userMealPlansRef, where('userId', '==', userId));
        const querySnapshot = await getDocs(q);

        const mealPlans = [];
        querySnapshot.forEach((snapshotDoc) => {
          mealPlans.push({ id: snapshotDoc.id, ...snapshotDoc.data() });
        });
        return mealPlans;
      } catch (error) {
        console.error('Error getting meal plans:', error);
      }
    } else {
      console.error('User not authenticated');
    }
  };

  const getUserFolders = async () => {
    const user = auth.currentUser;
    console.log(user)

    if (user) {
      try {
        const familyUserIds = await getFamilyUserIdsForCurrentUser();
        console.log(familyUserIds)
        const foldersRef = collection(db, 'folders');
        const snapshots = await Promise.all(
          familyUserIds.map((familyUserId) =>
            getDocs(query(foldersRef, where('userId', '==', familyUserId)))
          )
        );

        const folders = [];
        snapshots.forEach((querySnapshot) => {
          querySnapshot.forEach((folderDoc) => {
            folders.push({ id: folderDoc.id, ...folderDoc.data() });
          });
        });

        return folders;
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
      } catch (error) {
        console.error('Error updating folder name:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const createUserFolder = async (name) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const foldersRef = collection(db, 'folders');
        const newFolder = {
          name,
          recipes: [],
          userId: user.uid,
        };

        const folderDocRef = await addDoc(foldersRef, newFolder);
        return { id: folderDocRef.id, ...newFolder };
      } catch (error) {
        console.error('Error creating folder:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const deleteUserFolder = async (folderId) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const folderRef = doc(db, 'folders', folderId);
        await deleteDoc(folderRef);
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
        const folderRef = doc(db, 'folders', folderId);
        const folderSnap = await getDoc(folderRef);

        if (!folderSnap.exists()) {
          throw new Error('Folder not found');
        }

        const folderData = folderSnap.data();
        const existingRecipes = Array.isArray(folderData.recipes) ? folderData.recipes : [];

        const alreadyExists = existingRecipes.some(
          (existingRef) =>
            existingRef.recipeId === recipeRef.recipeId &&
            existingRef.isMyRecipe === recipeRef.isMyRecipe
        );

        if (alreadyExists) {
          return { alreadyExists: true };
        }

        await setDoc(
          folderRef,
          {
            recipes: [...existingRecipes, recipeRef],
            userId: user.uid,
          },
          { merge: true }
        );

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
        const nextRecipes = existingRecipes.filter(
          (existingRef) =>
            !(existingRef.recipeId === recipeRef.recipeId && existingRef.isMyRecipe === recipeRef.isMyRecipe)
        );

        await setDoc(
          folderRef,
          {
            recipes: nextRecipes,
            userId: user.uid,
          },
          { merge: true }
        );
      } catch (error) {
        console.error('Error removing recipe from folder:', error);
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
        const familyUserIds = await getFamilyUserIdsForCurrentUser();
        const recipesRef = collection(db, 'recipes');
        const snapshots = await Promise.all(
          familyUserIds.map((familyUserId) =>
            getDocs(query(recipesRef, where('userId', '==', familyUserId)))
          )
        );

        const recipes = [];
        snapshots.forEach((querySnapshot) => {
          querySnapshot.forEach((recipeDoc) => {
            recipes.push({ id: recipeDoc.id, ...recipeDoc.data() });
          });
        });

        return recipes;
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
        const familyUserIds = await getFamilyUserIdsForCurrentUser();

        // Try to find the recipe by checking each family member's potential docId
        for (const familyUserId of familyUserIds) {
          const docId = `${familyUserId}_${recipeId}`;
          const recipeRef = doc(db, 'recipes', docId);
          const recipeSnap = await getDoc(recipeRef);

          if (recipeSnap.exists()) {
            return { id: recipeSnap.id, ...recipeSnap.data() };
          }
        }

        // Fallback: query for the recipe by recipeId and verify it belongs to a family member
        const recipesRef = collection(db, 'recipes');
        const q = query(recipesRef, where('recipeId', '==', recipeId));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          // Find a recipe that belongs to a family member
          for (const recipeDoc of querySnapshot.docs) {
            const recipeData = recipeDoc.data();
            if (familyUserIds.includes(recipeData.userId)) {
              return { id: recipeDoc.id, ...recipeData };
            }
          }
        }

        return null;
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

        await setDoc(recipeRef, {
          ...recipeData,
          servings,
          recipeId,
          userId,
        }, { merge: true });

        return { id: docId, recipeId };
      } catch (error) {
        console.error('Error adding custom recipe:', error);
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
      } catch (error) {
        console.error('Error deleting custom recipe:', error);
        throw error;
      }
    } else {
      throw new Error('User not authenticated');
    }
  };

  const addMealPlanToUser = async (data, mealPlanName, groceryList) => {
    const user = auth.currentUser;

    if (user) {
      try {
        const userId = user.uid;
        const docId = `${userId}_${mealPlanName.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
        const recipeRef = doc(db, 'userMealPlans', docId);

        await setDoc(recipeRef, {
          title: mealPlanName,
          userId,
          groceryList,
          ...data,
        }, { merge: true });
      } catch (error) {
        console.error('Error adding meal plan:', error);
      }
    } else {
      console.error('User not authenticated');
    }
  };

  return {
    addRecipeToUser,
    getUserRecipeById,
    getUserRecipes,
    getUserMealPlans,
    getUserFolders,
    updateUserFolderName,
    createUserFolder,
    deleteUserFolder,
    addRecipeToFolder,
    removeRecipeFromFolder,
    getMyRecipes,
    getMyRecipeById,
    addMyRecipe,
    updateMyRecipe,
    deleteMyRecipe,
    addMealPlanToUser,
  };
}
