import type { Transaction } from 'firebase-admin/firestore';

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
};

export type JoinResult = {
  familyId: string;
  previousFamilyId: string;
  profile: Record<string, unknown>;
};

type JoinCheck = (state: { targetUsers: string[]; previousFamilyId: string }) => void;

// The membership move shared by invitations and family codes, run inside the
// caller's transaction: profile and both family docs land together, so a half-join
// can't orphan a user. `check` runs after the reads and may throw to abort.
export async function joinFamilyInTx(
  tx: Transaction,
  input: JoinInput,
  check?: JoinCheck
): Promise<JoinResult> {
  const userId = String(input.userId || '').trim();
  const targetFamilyId = String(input.targetFamilyId || '').trim();
  if (!userId) throw new InvitationError('User not authenticated.');
  if (!targetFamilyId) throw new InvitationError('Missing family to join.');

  const userRef = adminDb.collection('users').doc(userId);
  const targetRef = adminDb.collection('families').doc(targetFamilyId);
  const [userSnap, targetSnap] = await tx.getAll(userRef, targetRef);

  const existing = (userSnap.exists ? userSnap.data() : {}) as Record<string, unknown>;
  const previousFamilyId = String(existing.familyId || '').trim();
  const previousRef =
    previousFamilyId && previousFamilyId !== targetFamilyId
      ? adminDb.collection('families').doc(previousFamilyId)
      : null;
  const previousSnap = previousRef ? await tx.get(previousRef) : null;

  const targetUsers = normalizeUserIds(targetSnap.exists ? targetSnap.data()?.users : []);
  check?.({ targetUsers, previousFamilyId });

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
  tx.set(
    targetRef,
    {
      familyId: targetFamilyId,
      users: targetUsers.includes(userId) ? targetUsers : [...targetUsers, userId],
    },
    { merge: true }
  );

  // The family the user came from: drop them, and drop the family too if they
  // were the last one in it.
  if (previousRef && previousSnap?.exists) {
    const remaining = normalizeUserIds(previousSnap.data()?.users).filter((id) => id !== userId);
    if (remaining.length === 0) {
      tx.delete(previousRef);
    } else {
      tx.set(previousRef, { familyId: previousFamilyId, users: remaining }, { merge: true });
    }
  }

  return { familyId: targetFamilyId, previousFamilyId, profile };
}

// Marking the invitation in the same transaction is what stops a link staying
// replayable when that write fails.
export async function joinFamilyAndConsumeInvitation(
  input: JoinInput & { invitationId: string }
): Promise<JoinResult> {
  const invitationRef = adminDb.collection('invitations').doc(String(input.invitationId));

  return adminDb.runTransaction(async (tx) => {
    const invitation = (await tx.get(invitationRef)).data();
    if (!invitation) throw new InvitationError('Invitation not found or has expired.');

    // Re-checked inside the transaction: two tabs racing the same link must not
    // both win, which a check outside the transaction would allow.
    if (invitation.status === 'accepted') {
      throw new InvitationError('This invitation has already been accepted.');
    }

    const result = await joinFamilyInTx(tx, input);
    tx.update(invitationRef, { status: 'accepted', acceptedBy: result.profile.userId });
    return result;
  });
}
