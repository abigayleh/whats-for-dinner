import { randomInt } from 'node:crypto';
import type { Transaction } from 'firebase-admin/firestore';

import { adminDb } from './firebaseAdmin';
import { joinFamilyInTx, type JoinResult } from './familyJoin';

// A family's join code: 6 digits, one per family, never expires — regenerating is
// the only way to retire it. Codes are doc ids in an admin-only collection.
const codes = () => adminDb.collection('familyCodes');
const attempts = () => adminDb.collection('joinAttempts');

// Six digits is only 1M codes, so every join attempt counts against a per-user
// window; a success clears it.
export const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MS = 60 * 60 * 1000;

export const NOT_FOUND = "That code didn't work.";

export class FamilyCodeError extends Error {
  constructor(message: string, readonly status: number, readonly stale = false) {
    super(message);
    this.name = 'FamilyCodeError';
  }
}

export const generateCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const normalizeCode = (raw: unknown) => String(raw ?? '').replace(/\D/g, '');
export const isValidCode = (code: string) => /^\d{6}$/.test(code);

async function pickUnusedCode(tx: Transaction) {
  for (let i = 0; i < 5; i++) {
    const code = generateCode();
    if (!(await tx.get(codes().doc(code))).exists) return code;
  }
  throw new Error('Failed to generate a unique family code');
}

// Returns the family's code, minting one if it has none (or if rotating).
export async function getFamilyCode(familyId: string, uid: string, { rotate = false } = {}) {
  return adminDb.runTransaction(async (tx) => {
    const existing = await tx.get(codes().where('familyId', '==', familyId));
    if (!rotate && !existing.empty) return existing.docs[0].id;

    const code = await pickUnusedCode(tx);
    existing.docs.forEach((d) => tx.delete(d.ref));
    tx.set(codes().doc(code), { familyId, createdBy: uid, createdAt: new Date() });
    return code;
  });
}

// Counted before the lookup, atomically, so parallel guesses can't all slip
// under the limit together.
async function reserveAttempt(uid: string) {
  const ref = attempts().doc(uid);
  await adminDb.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    const now = Date.now();
    const fresh = !data || now - Number(data.windowStart) > ATTEMPT_WINDOW_MS;
    const count = fresh ? 1 : Number(data.count) + 1;
    if (count > ATTEMPT_LIMIT) {
      throw new FamilyCodeError('Too many tries — wait a bit and try again.', 429);
    }
    tx.set(ref, { count, windowStart: fresh ? now : data.windowStart });
  });
}

export async function joinFamilyByCode(input: {
  userId: string;
  email: string;
  name?: string;
  code: string;
}): Promise<JoinResult> {
  await reserveAttempt(input.userId);
  const codeRef = codes().doc(input.code);

  try {
    const result = await adminDb.runTransaction(async (tx) => {
      const targetFamilyId = String((await tx.get(codeRef)).data()?.familyId || '');
      if (!targetFamilyId) throw new FamilyCodeError(NOT_FOUND, 404);

      return joinFamilyInTx(tx, { ...input, targetFamilyId }, ({ targetUsers, previousFamilyId }) => {
        // An emptied family (its last member deleted their account) leaves its code behind.
        if (targetUsers.length === 0) throw new FamilyCodeError(NOT_FOUND, 404, true);
        if (previousFamilyId === targetFamilyId && targetUsers.includes(input.userId)) {
          throw new FamilyCodeError("You're already in this family.", 409);
        }
      });
    });
    await attempts().doc(input.userId).delete();
    return result;
  } catch (error) {
    if (error instanceof FamilyCodeError && error.stale) await codeRef.delete();
    throw error;
  }
}
