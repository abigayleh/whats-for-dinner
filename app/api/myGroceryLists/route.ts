import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  addDoc,
  collection,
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

    const groceryListRef = collection(db, 'groceryLists');
    const snapshots = await Promise.all(
      normalizedUserIds.map((userId) =>
        getDocs(query(groceryListRef, where('userId', '==', userId)))
      )
    );

    const groceryLists: Array<Record<string, unknown>> = [];
    snapshots.forEach((snapshot) => {
      snapshot.forEach((docSnap) => {
        groceryLists.push({ id: docSnap.id, ...docSnap.data() });
      });
    });

    return NextResponse.json({ groceryLists }, { status: 200 });
  } catch (error) {
    console.error('Error fetching grocery lists:', error);
    return NextResponse.json({ error: 'Failed to fetch grocery lists.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userId = String(body?.userId || '').trim();
    const name = String(body?.name || '').trim();

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const normalizedItems = rawItems
      .map((item: unknown) => String(item || '').trim())
      .filter((item: string) => item.length > 0)
      .map((item: string) => ({ name: item, checked: false }));

    if (!userId || !name || normalizedItems.length === 0) {
      return NextResponse.json({ error: 'Invalid grocery list payload.' }, { status: 400 });
    }

    const payload = {
      userId,
      name,
      items: normalizedItems,
      createdAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, 'groceryLists'), payload);
    return NextResponse.json({ id: docRef.id, ...payload }, { status: 201 });
  } catch (error) {
    console.error('Error creating grocery list:', error);
    return NextResponse.json({ error: 'Failed to create grocery list.' }, { status: 500 });
  }
}
