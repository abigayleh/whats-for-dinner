import { adminDb } from './firebaseAdmin';
import { normalizeUserIds } from './familyAccess';

// Thrown for anything the invited user should see. The route maps it to a 400;
// everything else stays a 500 with the cause in the log.
export class InvitationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvitationError';
  }
}

export type JoinInput = {
  userId: string;
  email: string;
  name?: string;
  targetFamilyId: string;
  invitationId: string;
};

export type JoinResult = {
  familyId: string;
  previousFamilyId: string;
  profile: Record<string, unknown>;
};

// The whole accept — profile, both family docs, and the invitation — lands in one
// transaction. Writing them piecemeal is how a half-join orphans a user (removed
// from the old family, pointing at one that never got created), and marking the
// invitation separately is how a link stays replayable when that write fails.
export async function joinFamilyAndConsumeInvitation(input: JoinInput): Promise<JoinResult> {
  const userId = String(input.userId || '').trim();
  const targetFamilyId = String(input.targetFamilyId || '').trim();
  if (!userId) throw new InvitationError('User not authenticated.');
  if (!targetFamilyId) throw new InvitationError('Missing family to join.');

  const userRef = adminDb.collection('users').doc(userId);
  const targetRef = adminDb.collection('families').doc(targetFamilyId);
  const invitationRef = adminDb.collection('invitations').doc(String(input.invitationId));

  return adminDb.runTransaction(async (tx) => {
    // Every read has to happen before the first write, so they go up front.
    const [userSnap, targetSnap, invitationSnap] = await tx.getAll(userRef, targetRef, invitationRef);

    const invitation = invitationSnap.data();
    if (!invitation) throw new InvitationError('Invitation not found or has expired.');

    // Re-checked inside the transaction: two tabs racing the same link must not
    // both win, which a check outside the transaction would allow.
    if (invitation.status === 'accepted') {
      throw new InvitationError('This invitation has already been accepted.');
    }

    const existing = (userSnap.exists ? userSnap.data() : {}) as Record<string, unknown>;
    const previousFamilyId = String(existing.familyId || '').trim();

    const previousRef =
      previousFamilyId && previousFamilyId !== targetFamilyId
        ? adminDb.collection('families').doc(previousFamilyId)
        : null;
    const previousSnap = previousRef ? await tx.get(previousRef) : null;

    const resolvedEmail = String(input.email || existing.email || '')
      .trim()
      .toLowerCase();
    const resolvedName = String(input.name || existing.name || '').trim() || 'Family member';

    const profile = {
      userId,
      name: resolvedName,
      email: resolvedEmail,
      signupEmail: existing.signupEmail || resolvedEmail,
      permission: existing.permission || 'MEMBER',
      familyId: targetFamilyId,
    };

    tx.set(userRef, profile, { merge: true });

    const targetUsers = normalizeUserIds(targetSnap.exists ? targetSnap.data()?.users : []);
    tx.set(
      targetRef,
      {
        familyId: targetFamilyId,
        users: targetUsers.includes(userId) ? targetUsers : [...targetUsers, userId],
      },
      { merge: true }
    );

    // The family the invited user came from: drop them, and drop the family too
    // if they were the last one in it.
    if (previousRef && previousSnap?.exists) {
      const remaining = normalizeUserIds(previousSnap.data()?.users).filter((id) => id !== userId);
      if (remaining.length === 0) {
        tx.delete(previousRef);
      } else {
        tx.set(previousRef, { familyId: previousFamilyId, users: remaining }, { merge: true });
      }
    }

    tx.update(invitationRef, { status: 'accepted', acceptedBy: userId });

    return { familyId: targetFamilyId, previousFamilyId, profile };
  });
}
