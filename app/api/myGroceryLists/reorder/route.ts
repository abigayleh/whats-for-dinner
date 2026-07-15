import { NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { doc, getFirestore, writeBatch } from 'firebase/firestore';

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

// Stamp `order` on every list to match its position in orderedIds. A list with no
// `order` yet sorts last (by createdAt) until the first reorder stamps them all.
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const rawIds = Array.isArray(body?.orderedIds) ? body.orderedIds : [];
    const orderedIds = Array.from(new Set(
      rawIds.map((id: unknown) => String(id || '').trim()).filter((id: string) => id.length > 0)
    )) as string[];

    if (orderedIds.length === 0) {
      return NextResponse.json({ error: 'Missing orderedIds.' }, { status: 400 });
    }

    const batch = writeBatch(db);
    orderedIds.forEach((id, index) => {
      batch.set(doc(db, 'groceryLists', id), { order: index }, { merge: true });
    });
    await batch.commit();

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error reordering grocery lists:', error);
    return NextResponse.json({ error: 'Failed to reorder grocery lists.' }, { status: 500 });
  }
}
