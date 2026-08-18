// Single source for the emulator/app coordinates. Imported by playwright.config.ts
// (which exports them into the dev server) and by the worker-side helpers.
export const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-forkyeah-test';
export const AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
export const FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
export const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
