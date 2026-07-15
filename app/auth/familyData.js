import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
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
