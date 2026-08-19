import { NextResponse } from 'next/server';

import { loadFamilyAccess } from '../../../lib/familyAccess';
import { adminDb } from '../../../lib/firebaseAdmin';
import { forbidden, requireUser, unauthorized } from '../../../lib/requireUser';
import { isGroceryCategory } from '../../../utils/groceryCategories';
import { captureError } from '../../../lib/captureError';

export const runtime = 'nodejs';

type GroceryListItem = { name: string; checked: boolean; category?: string };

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
    captureError(error, { route: 'GET /api/myGroceryLists/[id]' });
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
    // Only the keys present are written, so renaming a list leaves its items
    // untouched and vice versa.
    const update: { items?: GroceryListItem[]; name?: string } = {};

    if (Array.isArray(body?.items)) {
      update.items = body.items
        .map((item: { name?: unknown; checked?: unknown; category?: unknown }) => {
          const name = String(item?.name || '').trim();
          const checked = Boolean(item?.checked);
          // Firestore rejects undefined, so an unlabelled item omits the field
          // entirely rather than storing a blank one.
          if (!isGroceryCategory(item?.category)) return { name, checked };
          return { name, checked, category: item.category };
        })
        .filter((item: { name: string }) => item.name.length > 0);
    }

    if (body?.name !== undefined) {
      const name = String(body.name || '').trim();
      if (!name) {
        return NextResponse.json({ error: 'Invalid grocery list name.' }, { status: 400 });
      }
      update.name = name;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
    }

    await docRef.update(update);

    return NextResponse.json({ success: true, ...update }, { status: 200 });
  } catch (error) {
    console.error('Error updating grocery list:', error);
    captureError(error, { route: 'PATCH /api/myGroceryLists/[id]' });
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
    captureError(error, { route: 'DELETE /api/myGroceryLists/[id]' });
    return NextResponse.json({ error: 'Failed to delete grocery list.' }, { status: 500 });
  }
}
