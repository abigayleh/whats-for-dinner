import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';

// Family `users` may hold plain UID strings (normal path) or legacy {userId,...} objects
// (from older invite writes) — always resolve to a deduped list of UID strings.
export const normalizeFamilyUserIds = (users) => {
  if (!Array.isArray(users)) return [];
  return Array.from(new Set(
    users
      .map((member) => {
        if (typeof member === 'string') return member.trim();
        if (member && typeof member === 'object' && typeof member.userId === 'string') {
          return member.userId.trim();
        }
        return '';
      })
      .filter((id) => id.length > 0)
  ));
};

// Resolve every family member's UID for a familyId. Falls back to the current
// user alone when the family has no members or no familyId is set.
export const resolveFamilyUserIds = async (db, familyId, currentUserId) => {
  const normalizedCurrentUserId = typeof currentUserId === 'string' ? currentUserId.trim() : '';
  const fallback = normalizedCurrentUserId ? [normalizedCurrentUserId] : [];

  const normalizedFamilyId = String(familyId || '').trim();
  if (!normalizedFamilyId) return fallback;

  // Families are keyed by familyId as the doc id — read it directly first,
  // fall back to a collection scan only for any legacy docs that aren't.
  const familySnap = await getDoc(doc(db, 'families', normalizedFamilyId));
  let familyData = familySnap.exists() ? familySnap.data() : null;
  if (!familyData) {
    const familyQuerySnap = await getDocs(
      query(collection(db, 'families'), where('familyId', '==', normalizedFamilyId))
    );
    familyData = familyQuerySnap.empty ? null : familyQuerySnap.docs[0].data();
  }

  const ids = normalizeFamilyUserIds(familyData?.users);
  return ids.length === 0 ? fallback : ids;
};

// Shared "get everything for the whole family" read: fan out over every family
// UID and flatten the matching docs. Used by every family-scoped read so a member
// always sees all family members' data, not just their own.
export const fetchDocsForFamily = async (db, collectionName, familyUserIds) => {
  const ids = Array.isArray(familyUserIds) ? familyUserIds : [];
  const collectionRef = collection(db, collectionName);
  const snapshots = await Promise.all(
    ids.map((userId) => getDocs(query(collectionRef, where('userId', '==', userId))))
  );

  const docs = [];
  snapshots.forEach((snapshot) => {
    snapshot.forEach((docSnap) => {
      docs.push({ id: docSnap.id, ...docSnap.data() });
    });
  });
  return docs;
};

// Move a user into targetFamilyId and clean up the family they left: if that
// family has no members afterwards it is deleted, otherwise the member is removed.
export const joinFamilyCore = async (db, { userId, email, name, targetFamilyId }) => {
  const normalizedUserId = String(userId || '').trim();
  const normalizedFamilyId = String(targetFamilyId || '').trim();
  if (!normalizedUserId) throw new Error('User not authenticated');
  if (!normalizedFamilyId) throw new Error('Missing family to join.');

  const userRef = doc(db, 'users', normalizedUserId);
  const userSnap = await getDoc(userRef);
  const existing = userSnap.exists() ? userSnap.data() : {};
  const previousFamilyId = String(existing.familyId || '').trim();
  const resolvedEmail = String(email || existing.email || '').trim().toLowerCase();
  const resolvedName = String(name || existing.name || '').trim() || 'Family member';

  const userData = {
    userId: normalizedUserId,
    name: resolvedName,
    email: resolvedEmail,
    signupEmail: existing.signupEmail || resolvedEmail,
    permission: existing.permission || 'MEMBER',
    familyId: normalizedFamilyId,
  };
  await setDoc(userRef, userData, { merge: true });

  const targetRef = doc(db, 'families', normalizedFamilyId);
  const targetSnap = await getDoc(targetRef);
  const targetUsers = normalizeFamilyUserIds(targetSnap.exists() ? targetSnap.data().users : []);
  const nextUsers = targetUsers.includes(normalizedUserId)
    ? targetUsers
    : [...targetUsers, normalizedUserId];

  await setDoc(targetRef, {
    familyId: normalizedFamilyId,
    users: nextUsers,
  }, { merge: true });

  if (previousFamilyId && previousFamilyId !== normalizedFamilyId) {
    const previousRef = doc(db, 'families', previousFamilyId);
    const previousSnap = await getDoc(previousRef);
    if (previousSnap.exists()) {
      const remaining = normalizeFamilyUserIds(previousSnap.data().users)
        .filter((id) => id !== normalizedUserId);
      if (remaining.length === 0) {
        await deleteDoc(previousRef);
      } else {
        await setDoc(previousRef, { familyId: previousFamilyId, users: remaining }, { merge: true });
      }
    }
  }

  return { familyId: normalizedFamilyId, previousFamilyId, profile: { id: normalizedUserId, ...userData } };
};
