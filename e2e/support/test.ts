import { test as base, expect, type Page } from '@playwright/test';
import { createTestUser, type TestUser } from './emulator';
import { createRecorder, installStubs, type StubRecorder } from './stubs';

type Fixtures = {
  /** Recorder for stubbed traffic. Stubs are installed automatically. */
  stubs: StubRecorder;
  /** A fresh signed-up user, unique to this test. Not signed in yet. */
  user: TestUser;
  /** A page already signed in as `user`, sitting on /browse. */
  app: Page;
  /** Browser console errors seen during the test (asserted by the smoke spec). */
  consoleErrors: string[];
};

export const test = base.extend<Fixtures>({
  stubs: async ({ page }, use) => {
    const recorder = createRecorder();
    await installStubs(page, recorder);
    await use(recorder);
  },

  user: async ({}, use) => {
    await use(await createTestUser());
  },

  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (err) => errors.push(String(err)));
    await use(errors);
  },

  app: async ({ page, user, stubs }, use) => {
    void stubs; // force stub installation before the first navigation
    await signIn(page, user);
    await use(page);
  },
});

/**
 * Navigate and wait for the App Router client to boot. Without this a click can
 * land pre-hydration, and the form does a native GET submit instead of running
 * its onSubmit — which looks exactly like a failed login.
 */
export async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() =>
    Boolean((window as unknown as { next?: { router?: unknown } }).next?.router)
  );
}

/** Signs in through the real login form — the only supported way in (auth lives in IndexedDB). */
export async function signIn(page: Page, user: { email: string; password: string }) {
  await gotoHydrated(page, '/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/browse');
  // Attached, not visible: on a narrow viewport the only Logout lives inside the
  // closed mobile drawer. Checking for the *absence* of Login would be wrong — the
  // nav renders neither control while auth is still initialising, so that passes
  // before the user is actually signed in and races every later navigation.
  // A CSS locator, not getByRole: role queries skip aria-hidden subtrees, and on a
  // narrow viewport the only Logout sits inside the closed drawer (aria-hidden) while
  // the desktop one is display:none. Checking for the *absence* of Login would be
  // wrong too — the nav renders neither control while auth is still initialising, so
  // that passes before sign-in completes and races every later navigation.
  await expect(page.locator('button:has-text("Logout")').first()).toBeAttached();
}

export { expect };
