'use client';

import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { computeNextUserRecipe, isUserRecipeDocEmpty, type UserRecipeWrite } from './userRecipesCache';

export const userRecipeDocId = (userId: string, recipeId: string, isMyRecipe: boolean) =>
  `${userId}_${isMyRecipe ? `my_${recipeId}` : recipeId}`;

// The Firestore write behind favorite/wantToTry/rating: whole-doc setDoc (no
// merge), or deleteDoc once nothing is left to store. Shared by useRecipeApi's
// addRecipeToUser and the optimistic mutation hooks so the persisted logic has
// one home. Throws so callers can roll back.
export async function writeUserRecipe(
  recipeId: string | number,
  recipeType: UserRecipeWrite['recipeType'],
  ratingValue?: number | null,
  options: { isMyRecipe?: boolean } = {}
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    console.error('User not authenticated');
    return;
  }

  const isMyRecipe = Boolean(options.isMyRecipe);
  const normalizedRecipeId = String(recipeId);
  const ref = doc(db, 'userRecipes', userRecipeDocId(user.uid, normalizedRecipeId, isMyRecipe));

  const snap = await getDoc(ref);
  const existing = snap.exists() ? snap.data() : null;
  const next = computeNextUserRecipe(existing, {
    userId: user.uid,
    recipeId: normalizedRecipeId,
    isMyRecipe,
    recipeType,
    ratingValue,
  });

  if (isUserRecipeDocEmpty(next)) await deleteDoc(ref);
  else await setDoc(ref, next);
}
