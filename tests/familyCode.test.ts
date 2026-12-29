import { beforeEach, describe, expect, it } from 'vitest';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { clearEmulatorData, createTestUser, getTestEnv } from './helpers/emulator';
import { ATTEMPT_LIMIT, getFamilyCode, joinFamilyByCode } from '../app/lib/familyCode';

const { db } = getTestEnv();

async function seedUser(uid: string, email: string, familyId: string, users = [uid]) {
  await setDoc(doc(db, 'users', uid), { userId: uid, email, name: email, familyId });
  await setDoc(doc(db, 'families', familyId), { familyId, users });
}

const join = (userId: string, code: string) =>
  joinFamilyByCode({ userId, email: `${userId}@test.com`, name: 'Joiner', code });

describe('family codes', () => {
  let uidA: string, uidB: string;
  const famA = 'fam-A';
  const famB = 'fam-B';

  beforeEach(async () => {
    await clearEmulatorData();
    uidA = await createTestUser('a@test.com');
    uidB = await createTestUser('b@test.com');
    await seedUser(uidA, 'a@test.com', famA);
    await seedUser(uidB, 'b@test.com', famB);
  });

  it('mints one stable 6-digit code per family', async () => {
    const code = await getFamilyCode(famA, uidA);
    expect(code).toMatch(/^\d{6}$/);
    expect(await getFamilyCode(famA, uidA)).toBe(code);
  });

  it('retires the old code when regenerated', async () => {
    const oldCode = await getFamilyCode(famA, uidA);
    const newCode = await getFamilyCode(famA, uidA, { rotate: true });
    expect(newCode).not.toBe(oldCode);
    await expect(join(uidB, oldCode)).rejects.toMatchObject({ status: 404 });
  });

  it('moves the joiner into the family and deletes their emptied one', async () => {
    const result = await join(uidB, await getFamilyCode(famA, uidA));
    expect(result.familyId).toBe(famA);
    expect((await getDoc(doc(db, 'users', uidB))).data()?.familyId).toBe(famA);
    expect(((await getDoc(doc(db, 'families', famA))).data()?.users as string[]).sort())
      .toEqual([uidA, uidB].sort());
    expect((await getDoc(doc(db, 'families', famB))).exists()).toBe(false);
  });

  it('refuses your own family code', async () => {
    await expect(join(uidA, await getFamilyCode(famA, uidA))).rejects.toMatchObject({ status: 409 });
  });

  it('drops a code whose family has emptied out', async () => {
    const code = await getFamilyCode(famA, uidA);
    await setDoc(doc(db, 'families', famA), { familyId: famA, users: [] });
    await expect(join(uidB, code)).rejects.toMatchObject({ status: 404 });
    expect((await getDoc(doc(db, 'familyCodes', code))).exists()).toBe(false);
  });

  it('locks out a caller after too many guesses, and a success resets the count', async () => {
    const code = await getFamilyCode(famA, uidA);
    const wrong = code === '000000' ? '000001' : '000000';
    for (let i = 0; i < ATTEMPT_LIMIT - 1; i++) {
      await expect(join(uidB, wrong)).rejects.toMatchObject({ status: 404 });
    }
    await join(uidB, code);
    expect((await getDoc(doc(db, 'joinAttempts', uidB))).exists()).toBe(false);

    for (let i = 0; i < ATTEMPT_LIMIT; i++) {
      await expect(join(uidA, wrong)).rejects.toMatchObject({ status: 404 });
    }
    await expect(join(uidA, code)).rejects.toMatchObject({ status: 429 });
  });
});
