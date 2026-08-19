import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';

import { fetchFamilyDocs, loadFamilyAccess } from '../../lib/familyAccess';
import { adminDb } from '../../lib/firebaseAdmin';
import { requireUser, unauthorized } from '../../lib/requireUser';
import { captureError } from '../../lib/captureError';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { userIds } = await loadFamilyAccess(caller);
    const groceryLists = await fetchFamilyDocs('groceryLists', userIds);

    return NextResponse.json({ groceryLists }, { status: 200 });
  } catch (error) {
    console.error('Error fetching grocery lists:', error);
    captureError(error, { route: 'GET /api/myGroceryLists' });
    return NextResponse.json({ error: 'Failed to fetch grocery lists.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const body = await request.json();
    const name = String(body?.name || '').trim();

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const normalizedItems = rawItems
      .map((item: unknown) => String(item || '').trim())
      .filter((item: string) => item.length > 0)
      .map((item: string) => ({ name: item, checked: false }));

    // An empty list is valid — items can be added after it's created.
    if (!name) {
      return NextResponse.json({ error: 'Invalid grocery list payload.' }, { status: 400 });
    }

    const payload = {
      userId: caller.uid,
      name,
      items: normalizedItems,
      createdAt: FieldValue.serverTimestamp(),
    };

    const docRef = await adminDb.collection('groceryLists').add(payload);
    return NextResponse.json({ id: docRef.id, ...payload }, { status: 201 });
  } catch (error) {
    console.error('Error creating grocery list:', error);
    captureError(error, { route: 'POST /api/myGroceryLists' });
    return NextResponse.json({ error: 'Failed to create grocery list.' }, { status: 500 });
  }
}
