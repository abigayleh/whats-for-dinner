import { randomUUID } from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import { AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST, PROJECT_ID } from './env';

// firebase-admin reads these off the environment at init and then needs no real
// credentials, so set them before touching the SDK — each Playwright worker is
// its own process and does not inherit the webServer env.
process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR_HOST;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR_HOST;
process.env.GCLOUD_PROJECT = PROJECT_ID;

const app = getApps().length ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);

export type TestUser = {
  uid: string;
  email: string;
  password: string;
  name: string;
  familyId: string;
};

/** Wipes both emulators. Run once per suite, never mid-run — tests run parallel. */
export async function wipeEmulators() {
  await Promise.all([
    fetch(`http://${AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
      method: 'DELETE',
    }),
    fetch(
      `http://${FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
      { method: 'DELETE' }
    ),
  ]);
}

/**
 * Creates an isolated signed-up user plus the `users`/`families` docs the app's
 * own createUserProfile would have written, so tests start past the signup flow.
 */
export async function createTestUser(overrides: Partial<TestUser> = {}): Promise<TestUser> {
  const id = randomUUID().slice(0, 8);
  const email = (overrides.email ?? `e2e-${id}@forkyeah.test`).toLowerCase();
  const password = overrides.password ?? 'e2e-password-123';
  const name = overrides.name ?? `E2E Cook ${id}`;

  const record = await adminAuth.createUser({ email, password, displayName: name });
  const familyId = overrides.familyId ?? randomUUID();

  await writeUserProfile({ uid: record.uid, email, name, familyId });

  return { uid: record.uid, email, password, name, familyId };
}

/** Mirrors createUserProfile in app/auth/useUserDataContext.js — keep the shapes in sync. */
export async function writeUserProfile(user: {
  uid: string;
  email: string;
  name: string;
  familyId: string;
}) {
  await adminDb.doc(`users/${user.uid}`).set(
    {
      userId: user.uid,
      name: user.name,
      email: user.email,
      signupEmail: user.email,
      permission: 'ADMIN',
      familyId: user.familyId,
    },
    { merge: true }
  );

  const familyRef = adminDb.doc(`families/${user.familyId}`);
  const snap = await familyRef.get();
  const existing: string[] = Array.isArray(snap.data()?.users) ? snap.data()!.users : [];
  await familyRef.set(
    { familyId: user.familyId, users: [...existing.filter((u) => u !== user.uid), user.uid] },
    { merge: true }
  );
}

/** Puts a second user into an existing user's family, for data-sharing tests. */
export async function joinFamily(user: TestUser, familyId: string) {
  await writeUserProfile({ ...user, familyId });
  return { ...user, familyId };
}
