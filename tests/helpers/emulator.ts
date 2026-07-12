import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, type Auth } from 'firebase/auth';

export const PROJECT_ID = 'demo-forkyeah-test';
const HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const AUTH_PORT = 9099;

let cached: { app: FirebaseApp; db: Firestore; auth: Auth } | null = null;

// Single app connected to the emulators. connectXEmulator can only run once per
// instance, so we memoize and reuse across the whole test file.
export function getTestEnv() {
  if (cached) return cached;

  const app = getApps()[0] ?? initializeApp({ projectId: PROJECT_ID, apiKey: 'test-api-key' });
  const db = getFirestore(app);
  const auth = getAuth(app);

  connectFirestoreEmulator(db, HOST, FIRESTORE_PORT);
  connectAuthEmulator(auth, `http://${HOST}:${AUTH_PORT}`, { disableWarnings: true });

  cached = { app, db, auth };
  return cached;
}

export async function createTestUser(email: string, password = 'password123') {
  const { auth } = getTestEnv();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  return credential.user.uid;
}

export async function clearEmulatorData() {
  await Promise.all([
    fetch(
      `http://${HOST}:${FIRESTORE_PORT}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
      { method: 'DELETE' }
    ),
    fetch(`http://${HOST}:${AUTH_PORT}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
      method: 'DELETE',
    }),
  ]);
}
