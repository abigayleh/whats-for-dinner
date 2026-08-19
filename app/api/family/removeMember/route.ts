import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

import { loadFamilyAccess, normalizeUserIds } from '../../../lib/familyAccess';
import { adminDb } from '../../../lib/firebaseAdmin';
import { forbidden, requireUser, unauthorized } from '../../../lib/requireUser';
import { captureError } from '../../../lib/captureError';

export const runtime = 'nodejs';

// removeFamilyMember used to run in the browser: it wrote another user's
// users/{uid}.familyId and reshuffled families/{id}.users with no permission
// check at all — any member could evict anyone by uid, and a non-member could
// call it too. Those cross-user writes can't be expressed as Firestore rules, so
// the whole operation now happens here behind a verified token and a membership
// check, atomically.
export async function POST(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { memberUserId } = await request.json();
    const targetUid = String(memberUserId || '').trim();

    if (!targetUid) {
      return NextResponse.json({ error: 'Invalid family member.' }, { status: 400 });
    }
    if (targetUid === caller.uid) {
      return NextResponse.json({ error: 'You cannot remove yourself from your family.' }, { status: 400 });
    }

    // The check the client path never had: the caller and the member must share
    // an agreed family (loadFamilyAccess trusts neither doc alone).
    const { familyId, userIds } = await loadFamilyAccess(caller);
    if (!familyId || !userIds.includes(targetUid)) return forbidden();

    const familyRef = adminDb.collection('families').doc(familyId);
    const newFamilyId = randomUUID();
    const newFamilyRef = adminDb.collection('families').doc(newFamilyId);
    const removedUserRef = adminDb.collection('users').doc(targetUid);

    await adminDb.runTransaction(async (tx) => {
      const familySnap = await tx.get(familyRef);
      const remaining = normalizeUserIds(familySnap.data()?.users).filter((id) => id !== targetUid);

      // Drop the member from the current family, give them a fresh family of
      // their own, and repoint their profile at it.
      tx.set(familyRef, { familyId, users: remaining }, { merge: true });
      tx.set(newFamilyRef, { familyId: newFamilyId, users: [targetUid] }, { merge: true });
      tx.set(removedUserRef, { familyId: newFamilyId }, { merge: true });
    });

    return NextResponse.json(
      { success: true, removedUserId: targetUid, previousFamilyId: familyId, newFamilyId },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error removing family member:', error);
    captureError(error, { route: 'POST /api/family/removeMember' });
    return NextResponse.json({ error: 'Failed to remove family member.' }, { status: 500 });
  }
}