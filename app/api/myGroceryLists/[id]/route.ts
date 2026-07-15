import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { isGroceryCategory } from '../../../utils/groceryCategories';
import {
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  updateDoc,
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

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await params;
    const id = String(rawId || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing grocery list id.' }, { status: 400 });
    }

    const docRef = doc(db, 'groceryLists', id);
    const snapshot = await getDoc(docRef);

    if (!snapshot.exists()) {
      return NextResponse.json({ error: 'Grocery list not found.' }, { status: 404 });
    }

    return NextResponse.json({ groceryList: { id: snapshot.id, ...snapshot.data() } }, { status: 200 });
  } catch (error) {
    console.error('Error fetching grocery list:', error);
    return NextResponse.json({ error: 'Failed to fetch grocery list.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await params;
    const id = String(rawId || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing grocery list id.' }, { status: 400 });
    }

    const body = await request.json();
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    const normalizedItems = rawItems
      .map((item: { name?: unknown; checked?: unknown; category?: unknown }) => {
        const name = String(item?.name || '').trim();
        const checked = Boolean(item?.checked);
        // Firestore rejects undefined, so an unlabelled item omits the field
        // entirely rather than storing a blank one.
        if (!isGroceryCategory(item?.category)) return { name, checked };
        return { name, checked, category: item.category };
      })
      .filter((item: { name: string }) => item.name.length > 0);

    const docRef = doc(db, 'groceryLists', id);
    await updateDoc(docRef, { items: normalizedItems });

    return NextResponse.json({ success: true, items: normalizedItems }, { status: 200 });
  } catch (error) {
    console.error('Error updating grocery list:', error);
    return NextResponse.json({ error: 'Failed to update grocery list.' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await params;
    const id = String(rawId || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing grocery list id.' }, { status: 400 });
    }

    const docRef = doc(db, 'groceryLists', id);
    const snapshot = await getDoc(docRef);

    if (!snapshot.exists()) {
      return NextResponse.json({ error: 'Grocery list not found.' }, { status: 404 });
    }

    await deleteDoc(docRef);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting grocery list:', error);
    return NextResponse.json({ error: 'Failed to delete grocery list.' }, { status: 500 });
  }
}
