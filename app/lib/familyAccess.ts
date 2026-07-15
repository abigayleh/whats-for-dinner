import { adminAuth, adminDb } from './firebaseAdmin';

// A family doc's users array holds plain UID strings, but older invite writes
// stored { userId } objects — read both shapes or half a family goes missing.
export const normalizeUserIds = (users: unknown): string[] =>
  Array.isArray(users)
    ? users
        .map((entry) =>
          typeof entry === 'string' ? entry : String((entry as { userId?: unknown })?.userId ?? '')
        )
        .filter((id) => id.length > 0)
    : [];

export type FamilyAccess = {
  /** Every uid whose data this caller may reach, including their own. */
  userIds: string[];
  /** Lowercased addresses of those uids, taken from Firebase Auth. */
  emails: Set<string>;
  /** The family both sides agree the caller is in; '' when there is none. */
  familyId: string;
};

export type Caller = { uid: string; email?: string };

// Answers "what may this caller touch?" without believing anything the caller
// wrote about themselves. Two rules make that possible:
//   - membership must be agreed by BOTH the user doc and the family doc, so a
//     rewritten users/{uid}.familyId cannot unilaterally claim a family;
//   - addresses come from Firebase Auth, never from users/{uid}.email, which is
//     client-written and would otherwise let an attacker name themselves anyone.
export async function loadFamilyAccess(caller: Caller): Promise<FamilyAccess> {
  const userSnapshot = await adminDb.collection('users').doc(caller.uid).get();
  const claimedFamilyId = String(userSnapshot.data()?.familyId || '').trim();

  const userIds = new Set<string>([caller.uid]);
  let familyId = '';

  if (claimedFamilyId) {
    const familySnapshot = await adminDb.collection('families').doc(claimedFamilyId).get();
    const members = normalizeUserIds(familySnapshot.data()?.users);
    if (members.includes(caller.uid)) {
      familyId = claimedFamilyId;
      members.forEach((id) => userIds.add(id));
    }
  }

  const ids = Array.from(userIds);
  const emails = new Set<string>();

  // getUsers caps at 100 identifiers; a family will never approach that, but
  // slicing keeps a corrupt family doc from throwing instead of denying.
  const records = await adminAuth.getUsers(ids.slice(0, 100).map((uid) => ({ uid })));
  records.users.forEach((record) => {
    const email = String(record.email || '')
      .trim()
      .toLowerCase();
    if (email) emails.add(email);
  });

  return { userIds: ids, emails, familyId };
}
