import { NextResponse } from 'next/server';

import { loadFamilyAccess } from '../../../lib/familyAccess';
import { adminDb } from '../../../lib/firebaseAdmin';
import { forbidden, requireUser, unauthorized } from '../../../lib/requireUser';
import { captureError } from '../../../lib/captureError';

export const runtime = 'nodejs';

// Stamp `order` on every list to match its position in orderedIds. A list with no
// `order` yet sorts last (by createdAt) until the first reorder stamps them all.
export async function PATCH(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const body = await request.json();
    const rawIds = Array.isArray(body?.orderedIds) ? body.orderedIds : [];
    const orderedIds = Array.from(new Set(
      rawIds.map((id: unknown) => String(id || '').trim()).filter((id: string) => id.length > 0)
    )) as string[];

    if (orderedIds.length === 0) {
      return NextResponse.json({ error: 'Missing orderedIds.' }, { status: 400 });
    }

    const { userIds } = await loadFamilyAccess(caller);
    const refs = orderedIds.map((id) => adminDb.collection('groceryLists').doc(id));
    const snapshots = await adminDb.getAll(...refs);

    for (const snapshot of snapshots) {
      if (!snapshot.exists) {
        return NextResponse.json({ error: 'Grocery list not found.' }, { status: 404 });
      }
      if (!userIds.includes(String(snapshot.data()?.userId || ''))) return forbidden();
    }

    const batch = adminDb.batch();
    refs.forEach((ref, index) => {
      batch.set(ref, { order: index }, { merge: true });
    });
    await batch.commit();

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error reordering grocery lists:', error);
    captureError(error, { route: 'PATCH /api/myGroceryLists/reorder' });
    return NextResponse.json({ error: 'Failed to reorder grocery lists.' }, { status: 500 });
  }
}
