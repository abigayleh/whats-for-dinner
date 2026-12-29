import { beforeAll, describe, expect, it } from 'vitest';
import {
  collection, deleteDoc, doc, documentId, getDoc, getDocs, query, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getApps as getAdminApps, initializeApp as initAdmin } from 'firebase-admin/app';
import { getFirestore as getAdminDb } from 'firebase-admin/firestore';
import { clearEmulatorData, getTestEnv, PROJECT_ID } from './helpers/emulator';

// Exercises the REAL production firestore.rules (loaded via firebase.json), not
// the allow-all emulator config the rest of the suite uses. Run with
// `npm run test:rules`; the default `npm test` excludes this file because its
// deny-assertions can't hold under allow-all rules.

const { db, auth } = getTestEnv();
const adminDb = getAdminDb(getAdminApps()[0] ?? initAdmin({ projectId: PROJECT_ID }));

const as = (email: string) => signInWithEmailAndPassword(auth, email, 'password123');
const denied = (p: Promise<unknown>) =>
  expect(p).rejects.toMatchObject({ code: expect.stringContaining('permission-denied') });

let uA: string, uB: string, uC: string;
const famAB = 'fam-AB';
const famC = 'fam-C';

beforeAll(async () => {
  await clearEmulatorData();
  uA = (await createUserWithEmailAndPassword(auth, 'a@t.com', 'password123')).user.uid;
  uB = (await createUserWithEmailAndPassword(auth, 'b@t.com', 'password123')).user.uid;
  uC = (await createUserWithEmailAndPassword(auth, 'c@t.com', 'password123')).user.uid;

  // Seed through the client — this also proves the create/update rules allow the
  // legitimate signup shape (own user doc + a family you belong to).
  await as('a@t.com');
  await setDoc(doc(db, 'users', uA), { userId: uA, familyId: famAB });
  await setDoc(doc(db, 'families', famAB), { familyId: famAB, users: [uA] });
  await setDoc(doc(db, 'families', famAB), { familyId: famAB, users: [uA, uB] }, { merge: true });
  await setDoc(doc(db, 'recipes', `${uA}_r1`), { userId: uA, name: 'A r1' });
  await setDoc(doc(db, 'userRecipes', `${uA}_fav`), { userId: uA, favorite: true });
  await setDoc(doc(db, 'folders', `${uA}_f1`), { userId: uA, name: 'A folder', recipes: [] });

  await as('b@t.com');
  await setDoc(doc(db, 'users', uB), { userId: uB, familyId: famAB });
  await as('c@t.com');
  await setDoc(doc(db, 'users', uC), { userId: uC, familyId: famC });
  await setDoc(doc(db, 'families', famC), { familyId: famC, users: [uC] });

  // invitations are admin-only for writes — seed via admin (bypasses rules).
  await adminDb
    .collection('invitations')
    .doc('inv1')
    .set({ email: 'x@t.com', familyId: famAB, invitationToken: 'tok', status: 'pending' });
});

describe('recipes / folders / userRecipes (phase 1)', () => {
  it('owner reads and edits their own recipe', async () => {
    await as('a@t.com');
    expect((await getDoc(doc(db, 'recipes', `${uA}_r1`))).exists()).toBe(true);
    await updateDoc(doc(db, 'recipes', `${uA}_r1`), { name: 'A r1 edited' });
  });

  it('family member reads and edits a shared recipe', async () => {
    await as('b@t.com');
    expect((await getDoc(doc(db, 'recipes', `${uA}_r1`))).exists()).toBe(true);
    await updateDoc(doc(db, 'recipes', `${uA}_r1`), { name: 'edited by B' });
  });

  it('a shared-recipe edit cannot reassign ownership', async () => {
    await as('b@t.com');
    await denied(updateDoc(doc(db, 'recipes', `${uA}_r1`), { userId: uB }));
  });

  it('only the owner can create a recipe under their own userId', async () => {
    await as('b@t.com');
    await denied(setDoc(doc(db, 'recipes', `${uA}_r2`), { userId: uA, name: 'forged' }));
  });

  it('an outsider can neither read nor edit a family recipe', async () => {
    await as('c@t.com');
    await denied(getDoc(doc(db, 'recipes', `${uA}_r1`)));
    await denied(updateDoc(doc(db, 'recipes', `${uA}_r1`), { name: 'C hijack' }));
  });

  it('getDoc of a missing recipe returns not-found, not denied', async () => {
    await as('a@t.com');
    const snap = await getDoc(doc(db, 'recipes', `${uA}_missing`));
    expect(snap.exists()).toBe(false);
  });

  it('folders follow the same family read/edit rule', async () => {
    await as('b@t.com');
    expect((await getDoc(doc(db, 'folders', `${uA}_f1`))).exists()).toBe(true);
    await updateDoc(doc(db, 'folders', `${uA}_f1`), { name: 'renamed by B' });
    await as('c@t.com');
    await denied(getDoc(doc(db, 'folders', `${uA}_f1`)));
  });

  it('userRecipes is family-readable but writable only by its owner', async () => {
    await as('b@t.com');
    expect((await getDoc(doc(db, 'userRecipes', `${uA}_fav`))).exists()).toBe(true);
    await denied(updateDoc(doc(db, 'userRecipes', `${uA}_fav`), { favorite: false }));
    await as('a@t.com');
    await updateDoc(doc(db, 'userRecipes', `${uA}_fav`), { favorite: false });
  });

  it('a signed-out client cannot read a recipe', async () => {
    await signOut(auth);
    await denied(getDoc(doc(db, 'recipes', `${uA}_r1`)));
  });
});

describe('mealPlans / groceryLists (phase 2) — admin-route only', () => {
  it('a signed-in client cannot read or write groceryLists', async () => {
    await as('a@t.com');
    await denied(getDoc(doc(db, 'groceryLists', 'x')));
    await denied(setDoc(doc(db, 'groceryLists', 'x'), { userId: uA, items: [] }));
  });

  it('a signed-in client cannot read or write mealPlans', async () => {
    await as('a@t.com');
    await denied(getDoc(doc(db, 'mealPlans', 'x')));
    await denied(setDoc(doc(db, 'mealPlans', 'x'), { userId: uA }));
  });
});

describe('users / families / invitations (phase 3)', () => {
  it('owner reads and updates own user doc but cannot repoint familyId', async () => {
    await as('a@t.com');
    expect((await getDoc(doc(db, 'users', uA))).exists()).toBe(true);
    await updateDoc(doc(db, 'users', uA), { name: 'Alice' });
    await denied(updateDoc(doc(db, 'users', uA), { familyId: famC }));
  });

  it('no client can delete a user doc', async () => {
    await as('a@t.com');
    await denied(deleteDoc(doc(db, 'users', uA)));
  });

  it('a family member reads another member and batch-reads members', async () => {
    await as('b@t.com');
    expect((await getDoc(doc(db, 'users', uA))).exists()).toBe(true);
    const snap = await getDocs(query(collection(db, 'users'), where(documentId(), 'in', [uA, uB])));
    expect(snap.size).toBe(2);
  });

  it('an outsider cannot read a member user doc', async () => {
    await as('c@t.com');
    await denied(getDoc(doc(db, 'users', uA)));
  });

  it('a family is readable only by its members', async () => {
    await as('b@t.com');
    expect((await getDoc(doc(db, 'families', famAB))).exists()).toBe(true);
    await as('c@t.com');
    await denied(getDoc(doc(db, 'families', famAB)));
  });

  it('an outsider cannot add themselves to a family, and no one can delete one', async () => {
    await as('c@t.com');
    await denied(setDoc(doc(db, 'families', famAB), { users: [uA, uB, uC] }, { merge: true }));
    await denied(deleteDoc(doc(db, 'families', famAB)));
  });

  it('a user may create a family that includes them but not one that excludes them', async () => {
    await as('c@t.com');
    await setDoc(doc(db, 'families', 'fam-C2'), { familyId: 'fam-C2', users: [uC] });
    await denied(setDoc(doc(db, 'families', 'fam-X'), { familyId: 'fam-X', users: [uA] }));
  });

  it('invitations are family-readable, outsider-denied, and never client-writable', async () => {
    await as('a@t.com');
    const mine = await getDocs(query(collection(db, 'invitations'), where('familyId', '==', famAB)));
    expect(mine.size).toBe(1);
    await denied(setDoc(doc(db, 'invitations', 'inv2'), { familyId: famAB }));
    await as('c@t.com');
    await denied(getDocs(query(collection(db, 'invitations'), where('familyId', '==', famAB))));
  });

  it('family codes and join attempts are never client-readable or writable', async () => {
    await adminDb.collection('familyCodes').doc('123456').set({ familyId: famAB });
    await as('a@t.com');
    await denied(getDoc(doc(db, 'familyCodes', '123456')));
    await denied(getDocs(query(collection(db, 'familyCodes'), where('familyId', '==', famAB))));
    await denied(setDoc(doc(db, 'familyCodes', '654321'), { familyId: famAB }));
    await denied(getDoc(doc(db, 'joinAttempts', uA)));
    await denied(setDoc(doc(db, 'joinAttempts', uA), { count: 0 }));
  });
});