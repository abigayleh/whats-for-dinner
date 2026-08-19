import { NextResponse } from 'next/server';

import { loadFamilyAccess } from '../../lib/familyAccess';
import { adminDb } from '../../lib/firebaseAdmin';
import { requireUser, unauthorized } from '../../lib/requireUser';
import { isGroceryCategory } from '../../utils/groceryCategories';
import { captureError } from '../../lib/captureError';

export const runtime = 'nodejs';

type QuickAddItem = { name: string; category?: string };

// One shared list per family. loadFamilyAccess only returns a familyId that the
// user doc and the family doc agree on, so an unfamilied caller gets their own
// doc rather than falling into a shared '' bucket with every other such caller.
const docIdFor = (familyId: string, uid: string) => familyId || `user:${uid}`;

const normalizeItems = (raw: unknown): QuickAddItem[] =>
  (Array.isArray(raw) ? raw : [])
    .map((entry) => {
      const item = entry as { name?: unknown; category?: unknown };
      const name = String(item?.name || '').trim();
      // Firestore rejects undefined, so an untagged item omits the field
      // entirely rather than storing a blank one.
      if (!isGroceryCategory(item?.category)) return { name };
      return { name, category: item.category };
    })
    .filter((item) => item.name.length > 0);

export async function GET(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { familyId } = await loadFamilyAccess(caller);
    const snapshot = await adminDb.collection('quickAddItems').doc(docIdFor(familyId, caller.uid)).get();

    return NextResponse.json({ items: normalizeItems(snapshot.data()?.items) });
  } catch (error) {
    console.error('Failed to load quick add items:', error);
    captureError(error, { route: 'GET /api/quickAddItems' });
    return NextResponse.json({ error: 'Failed to load quick add items.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const body = await request.json();
    const items = normalizeItems(body?.items);
    const { familyId } = await loadFamilyAccess(caller);

    await adminDb
      .collection('quickAddItems')
      .doc(docIdFor(familyId, caller.uid))
      .set({ familyId, items, updatedBy: caller.uid });

    return NextResponse.json({ items });
  } catch (error) {
    console.error('Failed to save quick add items:', error);
    captureError(error, { route: 'PUT /api/quickAddItems' });
    return NextResponse.json({ error: 'Failed to save quick add items.' }, { status: 500 });
  }
}
