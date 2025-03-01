'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { doc, setDoc, getDoc, getDocs, collection, query, where } from 'firebase/firestore';
import { db, auth } from './firebaseConfig';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = () => {
    const provider = new GoogleAuthProvider();
    return signInWithPopup(auth, provider);
  };

  const signUpWithEmail = (email, password) => {
    return createUserWithEmailAndPassword(auth, email, password);
  };

  const signInWithEmail = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const logOut = () => {
    return signOut(auth);
  };

  const addRecipeToUser = async (recipeId, recipeType, ratingValue) => {
    const user = auth.currentUser;
    
    if (user) {
      try {
        const userId = user.uid;
        const docId = `${userId}_${recipeId}`;
        const recipeRef = doc(db, "userRecipes", docId);

        const recipeSnap = await getDoc(recipeRef);
        let existingData = { favorite: false, wantToTry: false, rating: null };
  
        if (recipeSnap.exists()) {
          existingData = recipeSnap.data();
        }
        const updatedData = {
          userId,
          recipeId,
          favorite: recipeType === "favorite" ? !existingData.favorite : existingData.favorite,
          wantToTry: recipeType === "wantToTry" ? !existingData.wantToTry : existingData.wantToTry,
          rating: recipeType === "rating" ? ratingValue : existingData.rating
        };
  
        await setDoc(recipeRef, updatedData);
        console.log('Recipe added to user!');
      } catch (error) {
        console.error('Error adding recipe:', error);
      }
    } else {
      console.error('User not authenticated');
    }
  };

  const getUserRecipeById = async (recipeId) => {
    const user = auth.currentUser;
    
    if (user) {
      try {
        const userRecipeRef = doc(db, 'userRecipes', `${user.uid}_${recipeId}`); 
        const docSnap = await getDoc(userRecipeRef);
  
        if (docSnap.exists()) {
          console.log("Recipe data:", docSnap.data());
          return docSnap.data();
        } else {
          console.log("No such document!");
          return null;
        }
      } catch (error) {
        console.error("Error retrieving document:", error);
        return null;
      }
    } else {
      console.error("No user is logged in.");
      return null;
    }
  };

  const getUserRecipes = async () => {
    const user = auth.currentUser;
    if (user) {
      try {
        const userId = user.uid;
        const userRecipesRef = collection(db, "userRecipes");
        const q = query(userRecipesRef, where("userId", "==", userId));
        const querySnapshot = await getDocs(q);
    
        let recipes = [];
        querySnapshot.forEach((doc) => {
          recipes.push({ id: doc.id, ...doc.data() });
        });
        console.log(recipes)
    
        return recipes;
      } catch (error) {
        console.error("Error retrieving user recipes:", error);
        return [];
      }
    } else {
      console.error("No user is logged in.");
      return null;
    }
  };

  const getUserMealPlans = async () => {
    const user = auth.currentUser;
    
    if (user) {
      try {
        const userId = user.uid;
        const userMealPlansRef = collection(db, "userMealPlans");
        const q = query(userMealPlansRef, where("userId", "==", userId));
        const querySnapshot = await getDocs(q);
    
        let mealPlans = [];
        querySnapshot.forEach((doc) => {
          mealPlans.push({ id: doc.id, ...doc.data() });
        });
        return mealPlans;
      } catch (error) {
        console.error('Error getting meal plans:', error);
      }
    } else {
      console.error('User not authenticated');
    }
  };

  const addMealPlanToUser = async (data, mealPlanName, groceryList) => {
    const user = auth.currentUser;
    
    if (user) {
      try {
        const userId = user.uid;
        const docId = `${userId}_${mealPlanName.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
        const recipeRef = doc(db, "userMealPlans", docId);
  
        await setDoc(recipeRef, {
          title: mealPlanName,
          userId: userId,
          groceryList: groceryList,
          ...data,
        }, { merge: true });
        console.log('Meal plan added to user!');
      } catch (error) {
        console.error('Error adding meal plan:', error);
      }
    } else {
      console.error('User not authenticated');
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, signInWithGoogle, signUpWithEmail, signInWithEmail, logOut, 
        addRecipeToUser, getUserRecipeById, getUserRecipes, 
        getUserMealPlans, addMealPlanToUser, loading }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
