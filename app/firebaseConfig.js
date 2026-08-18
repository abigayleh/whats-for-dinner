import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyA_0Tq8pYxdri8AhdgpcLXCAtpsYMZDiEg",
  authDomain: "forkyeah-89109.firebaseapp.com",
  projectId: "forkyeah-89109",
  storageBucket: "forkyeah-89109.firebasestorage.app",
  messagingSenderId: "888702110970",
  appId: "1:888702110970:web:33b28857d881145755cd43",
  measurementId: "G-FFC8KQR6N0"
};

// E2E only: point the browser SDK at the local emulators. Inert in every real
// build — NEXT_PUBLIC_USE_EMULATOR is set solely by playwright.config.ts.
// The projectId must be overridden too: the emulator namespaces data per project,
// so leaving the prod id here would put browser writes out of the server's reach.
const useEmulator = process.env.NEXT_PUBLIC_USE_EMULATOR === '1';
if (useEmulator) {
  firebaseConfig.projectId = process.env.NEXT_PUBLIC_EMULATOR_PROJECT_ID || 'demo-forkyeah-test';
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export { db, auth };
