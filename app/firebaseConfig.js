import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyA_0Tq8pYxdri8AhdgpcLXCAtpsYMZDiEg",
  authDomain: "forkyeah-89109.firebaseapp.com",
  projectId: "forkyeah-89109",
  storageBucket: "forkyeah-89109.firebasestorage.app",
  messagingSenderId: "888702110970",
  appId: "1:888702110970:web:33b28857d881145755cd43",
  measurementId: "G-FFC8KQR6N0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
export { db, auth };