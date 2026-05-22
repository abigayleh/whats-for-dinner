import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyA_0Tq8pYxdri8AhdgpcLXCAtpsYMZDiEg',
  authDomain: 'forkyeah-89109.firebaseapp.com',
  projectId: 'forkyeah-89109',
  storageBucket: 'forkyeah-89109.firebasestorage.app',
  messagingSenderId: '888702110970',
  appId: '1:888702110970:web:33b28857d881145755cd43',
  measurementId: 'G-FFC8KQR6N0',
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userIdsParam = searchParams.get('userIds') || '';
    const singleUserIdParam = searchParams.get('userId') || '';

    const normalizedUserIds = Array.from(new Set(
      `${userIdsParam}${singleUserIdParam ? `,${singleUserIdParam}` : ''}`
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id.length > 0)
    ));

    if (normalizedUserIds.length === 0) {
      return NextResponse.json({ error: 'Missing userId(s).' }, { status: 400 });
    }

    const mealPlansRef = collection(db, 'mealPlans');
    const snapshots = await Promise.all(
      normalizedUserIds.map((userId) =>
        getDocs(query(mealPlansRef, where('userId', '==', userId)))
      )
    );

    const plans: Array<Record<string, unknown>> = [];
    snapshots.forEach((snapshot) => {
      snapshot.forEach((docSnap) => {
        plans.push({ id: docSnap.id, ...docSnap.data() });
      });
    });

    return NextResponse.json({ plans }, { status: 200 });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    return NextResponse.json({ error: 'Failed to fetch meal plans.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      userId,
      recipeId,
      isMyRecipe,
      servings,
      date,
      type,
    } = body || {};

    const normalizedUserId = String(userId || '').trim();
    const normalizedRecipeId = String(recipeId || '').trim();
    const normalizedDate = String(date || '').trim();
    const normalizedType = String(type || '').trim().toLowerCase();
    const validTypes = new Set(['breakfast', 'lunch', 'dinner', 'snack']);

    if (!normalizedUserId || !normalizedRecipeId || !normalizedDate || !validTypes.has(normalizedType)) {
      return NextResponse.json({ error: 'Invalid meal plan payload.' }, { status: 400 });
    }

    const parsedServings = Number.parseInt(String(servings), 10);

    const payload = {
      userId: normalizedUserId,
      recipeId: normalizedRecipeId,
      isMyRecipe: Boolean(isMyRecipe),
      servings: Number.isFinite(parsedServings) ? Math.max(1, parsedServings) : 2,
      date: normalizedDate,
      type: normalizedType,
      createdAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, 'mealPlans'), payload);

    return NextResponse.json({ id: docRef.id, ...payload }, { status: 201 });
  } catch (error) {
    console.error('Error creating meal plan:', error);
    return NextResponse.json({ error: 'Failed to create meal plan.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing meal plan id.' }, { status: 400 });
    }

    await deleteDoc(doc(db, 'mealPlans', id));
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting meal plan:', error);
    return NextResponse.json({ error: 'Failed to delete meal plan.' }, { status: 500 });
  }
}
