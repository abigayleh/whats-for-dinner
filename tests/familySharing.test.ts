import { beforeEach, describe, expect, it } from 'vitest';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { clearEmulatorData, createTestUser, getTestEnv } from './helpers/emulator';
import { fetchDocsForFamily, resolveFamilyUserIds } from '../app/auth/familyData';
import { joinFamilyAndConsumeInvitation } from '../app/lib/familyJoin';

const { db } = getTestEnv();

// Every collection that should be shared across a family.
const SHARED_COLLECTIONS = ['recipes', 'userRecipes', 'folders', 'mealPlans', 'groceryLists'];

async function seedUser(uid: string, email: string, familyId: string) {
  await setDoc(doc(db, 'users', uid), { userId: uid, email, name: email, permission: 'ADMIN', familyId });
  await setDoc(doc(db, 'families', familyId), { familyId, users: [uid] });
}

async function seedFamilyData(uid: string, label: string) {
  await setDoc(doc(db, 'recipes', `${uid}_r`), { userId: uid, name: `${label} recipe` });
  await setDoc(doc(db, 'userRecipes', `${uid}_fav`), { userId: uid, favorite: true });
  await setDoc(doc(db, 'folders', `${uid}_f`), { userId: uid, name: `${label} folder`, recipes: [] });
  await setDoc(doc(db, 'mealPlans', `${uid}_m`), { userId: uid, recipeId: 'x', date: '2026-01-01', type: 'dinner' });
  await setDoc(doc(db, 'groceryLists', `${uid}_g`), { userId: uid, name: `${label} list`, items: [] });
}

const userIdsOf = (docs: Array<Record<string, unknown>>) => docs.map((d) => d.userId).sort();

// Mirrors what PUT /api/acceptInvitation does once the caller's email checks out.
const joinViaInvitation = async (uid: string, email: string, name: string, targetFamilyId: string) => {
  const invitationId = `inv-${uid}-${targetFamilyId}`;
  await setDoc(doc(db, 'invitations', invitationId), {
    email,
    familyId: targetFamilyId,
    invitationToken: `tok-${invitationId}`,
    status: 'pending',
  });
  return joinFamilyAndConsumeInvitation({ userId: uid, email, name, targetFamilyId, invitationId });
};

describe('family data sharing', () => {
  let uidA: string;
  let uidB: string;
  let famA: string;
  let famB: string;

  beforeEach(async () => {
    await clearEmulatorData();
    uidA = await createTestUser('a@test.com');
    uidB = await createTestUser('b@test.com');
    famA = `${uidA}-family`;
    famB = `${uidB}-family`;
    await seedUser(uidA, 'a@test.com', famA);
    await seedUser(uidB, 'b@test.com', famB);
    await seedFamilyData(uidA, 'A');
    await seedFamilyData(uidB, 'B');
  });

  it('keeps each user isolated before joining', async () => {
    expect(await resolveFamilyUserIds(db, famA, uidA)).toEqual([uidA]);
    expect(await resolveFamilyUserIds(db, famB, uidB)).toEqual([uidB]);

    const ids = await resolveFamilyUserIds(db, famA, uidA);
    for (const collectionName of SHARED_COLLECTIONS) {
      const docs = await fetchDocsForFamily(db, collectionName, ids);
      expect(userIdsOf(docs)).toEqual([uidA]);
    }
  });

  it('shares every collection and deletes the emptied family when B joins A', async () => {
    await joinViaInvitation(uidB, 'b@test.com', 'B', famA);

    // B moved into A's family.
    const bProfile = await getDoc(doc(db, 'users', uidB));
    expect(bProfile.data()?.familyId).toBe(famA);

    const famADoc = await getDoc(doc(db, 'families', famA));
    expect((famADoc.data()?.users as string[]).sort()).toEqual([uidA, uidB].sort());

    // B's old, now-empty family is deleted.
    const famBDoc = await getDoc(doc(db, 'families', famB));
    expect(famBDoc.exists()).toBe(false);

    // Both members resolve to the full family.
    const idsFromA = await resolveFamilyUserIds(db, famA, uidA);
    const idsFromB = await resolveFamilyUserIds(db, famA, uidB);
    expect(idsFromA.sort()).toEqual([uidA, uidB].sort());
    expect(idsFromB.sort()).toEqual([uidA, uidB].sort());

    // Every shared collection now returns both members' docs.
    for (const collectionName of SHARED_COLLECTIONS) {
      const docs = await fetchDocsForFamily(db, collectionName, idsFromA);
      expect(userIdsOf(docs)).toEqual([uidA, uidB].sort());
    }
  });

  // The invitation used to be marked accepted by a separate, best-effort client
  // write, so a failure there left the link live for anyone holding it.
  it('consumes the invitation in the same transaction as the join', async () => {
    await joinViaInvitation(uidB, 'b@test.com', 'B', famA);

    const invitation = await getDoc(doc(db, 'invitations', `inv-${uidB}-${famA}`));
    expect(invitation.data()?.status).toBe('accepted');
    expect(invitation.data()?.acceptedBy).toBe(uidB);
  });

  it('refuses to redeem an invitation twice', async () => {
    await joinViaInvitation(uidB, 'b@test.com', 'B', famA);

    await expect(
      joinFamilyAndConsumeInvitation({
        userId: uidB,
        email: 'b@test.com',
        name: 'B',
        targetFamilyId: famA,
        invitationId: `inv-${uidB}-${famA}`,
      })
    ).rejects.toThrow(/already been accepted/);
  });

  it('does not delete the old family when other members remain', async () => {
    const uidC = await createTestUser('c@test.com');
    await setDoc(doc(db, 'users', uidC), { userId: uidC, email: 'c@test.com', familyId: famB });
    await setDoc(doc(db, 'families', famB), { familyId: famB, users: [uidB, uidC] });

    await joinViaInvitation(uidB, 'b@test.com', 'B', famA);

    const famBDoc = await getDoc(doc(db, 'families', famB));
    expect(famBDoc.exists()).toBe(true);
    expect(famBDoc.data()?.users).toEqual([uidC]);
  });
});
