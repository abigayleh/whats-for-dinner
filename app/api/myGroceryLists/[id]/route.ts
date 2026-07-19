import { NextResponse } from 'next/server';

import { loadFamilyAccess } from '../../../lib/familyAccess';
import { adminDb } from '../../../lib/firebaseAdmin';
import { forbidden, requireUser, unauthorized } from '../../../lib/requireUser';
import { isGroceryCategory } from '../../../utils/groceryCategories';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { id: rawId } = await params;
    const id = String(rawId || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing grocery list id.' }, { status: 400 });
    }

    const docRef = adminDb.collection('groceryLists').doc(id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: 'Grocery list not found.' }, { status: 404 });
    }

    const { userIds } = await loadFamilyAccess(caller);
    if (!userIds.includes(String(snapshot.data()?.userId || ''))) return forbidden();

    return NextResponse.json({ groceryList: { id: snapshot.id, ...snapshot.data() } }, { status: 200 });
  } catch (error) {
    console.error('Error fetching grocery list:', error);
    return NextResponse.json({ error: 'Failed to fetch grocery list.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { id: rawId } = await params;
    const id = String(rawId || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing grocery list id.' }, { status: 400 });
    }

    const docRef = adminDb.collection('groceryLists').doc(id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: 'Grocery list not found.' }, { status: 404 });
    }

    const { userIds } = await loadFamilyAccess(caller);
    if (!userIds.includes(String(snapshot.data()?.userId || ''))) return forbidden();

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

    await docRef.update({ items: normalizedItems });

    return NextResponse.json({ success: true, items: normalizedItems }, { status: 200 });
  } catch (error) {
    console.error('Error updating grocery list:', error);
    return NextResponse.json({ error: 'Failed to update grocery list.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { id: rawId } = await params;
    const id = String(rawId || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing grocery list id.' }, { status: 400 });
    }

    const docRef = adminDb.collection('groceryLists').doc(id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: 'Grocery list not found.' }, { status: 404 });
    }

    const { userIds } = await loadFamilyAccess(caller);
    if (!userIds.includes(String(snapshot.data()?.userId || ''))) return forbidden();

    await docRef.delete();
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting grocery list:', error);
    return NextResponse.json({ error: 'Failed to delete grocery list.' }, { status: 500 });
  }
}
