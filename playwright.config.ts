import { defineConfig, devices } from '@playwright/test';
import {
  AUTH_EMULATOR_HOST,
  BASE_URL,
  FIRESTORE_EMULATOR_HOST,
  PROJECT_ID,
} from './e2e/support/env';

// Both the browser SDK (NEXT_PUBLIC_*) and firebase-admin in the route handlers
// read these; admin auto-targets the emulators from the *_EMULATOR_HOST pair.
const emulatorEnv = {
  NEXT_PUBLIC_USE_EMULATOR: '1',
  NEXT_PUBLIC_EMULATOR_PROJECT_ID: PROJECT_ID,
  FIREBASE_AUTH_EMULATOR_HOST: AUTH_EMULATOR_HOST,
  FIRESTORE_EMULATOR_HOST,
  GCLOUD_PROJECT: PROJECT_ID,
  GOOGLE_CLOUD_PROJECT: PROJECT_ID,
  FIREBASE_PROJECT_ID: PROJECT_ID,
  NEXT_PUBLIC_APP_URL: BASE_URL,
  // Not a real key, and never used: every send is stubbed in the browser. It is
  // only here because four routes do `new Resend(process.env.RESEND_API_KEY)` at
  // module scope, which throws on import and 500s even the non-email methods.
  RESEND_API_KEY: 're_e2e_placeholder_key',
  // Deliberately absent: every other external key. The stub layer intercepts
  // those calls, so a missing key proves the suite never reaches the service.
};

export default defineConfig({
  testDir: './e2e/specs',
  globalSetup: './e2e/support/globalSetup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }], ['list']]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
      // The mobile project's testMatch only selects; it does not deselect here.
      testIgnore: /mobile\.spec\.ts$/,
    },
    {
      // components/Menu.tsx renders a separate mobile drawer the desktop project
      // never exercises, so a narrow-viewport project is not redundant.
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.ts$/,
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: emulatorEnv,
  },
});
