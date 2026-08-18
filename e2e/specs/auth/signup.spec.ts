import { expect, gotoHydrated, test } from '../../support/test';
import { adminDb, createTestUser } from '../../support/emulator';

const uniqueEmail = () => `signup-${Date.now()}-${Math.random().toString(16).slice(2, 8)}@forkyeah.test`;

test.describe('Sign up', () => {
  test('creates an account, names it, and lands on Browse', async ({ page, stubs }) => {
    const email = uniqueEmail();

    await gotoHydrated(page, '/signup');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('e2e-password-123');
    await page.getByLabel('Confirm Password').fill('e2e-password-123');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await page.waitForURL('**/createAccount');
    await page.getByLabel('Name').fill('Newly Signed Up');
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.waitForURL('**/browse');
    await expect(page.getByRole('link', { name: 'Saved Recipes' }).first()).toBeVisible();

    // The profile + family docs the rest of the app depends on must both exist.
    const users = await adminDb.collection('users').where('email', '==', email).get();
    expect(users.size).toBe(1);
    const profile = users.docs[0].data();
    expect(profile.name).toBe('Newly Signed Up');
    expect(profile.permission).toBe('ADMIN');

    const family = await adminDb.doc(`families/${profile.familyId}`).get();
    expect(family.data()?.users).toContain(profile.userId);

    expect(stubs.emails.map((e) => e.route)).toContain('/api/emails/sendOnboardingEmail');
  });

  test('rejects a password under six characters', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/signup');
    await page.getByLabel('Email').fill(uniqueEmail());
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByLabel('Confirm Password').fill('short');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page.getByText('Password must be at least 6 characters.')).toBeVisible();
    await expect(page).toHaveURL(/\/signup/);
  });

  test('rejects mismatched passwords', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/signup');
    await page.getByLabel('Email').fill(uniqueEmail());
    await page.getByLabel('Password', { exact: true }).fill('e2e-password-123');
    await page.getByLabel('Confirm Password').fill('e2e-password-456');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page.getByText('Passwords do not match.')).toBeVisible();
  });

  test('rejects an email that already has an account', async ({ page, user, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/signup');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill('e2e-password-123');
    await page.getByLabel('Confirm Password').fill('e2e-password-123');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page.getByText('Could not create account. Please try again.')).toBeVisible();
  });

  test('requires a name before the profile is created', async ({ page, stubs }) => {
    void stubs;
    const email = uniqueEmail();

    await gotoHydrated(page, '/signup');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('e2e-password-123');
    await page.getByLabel('Confirm Password').fill('e2e-password-123');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await page.waitForURL('**/createAccount');

    await page.getByLabel('Name').fill('   ');
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByText('Please enter your name.')).toBeVisible();
    await expect(page).toHaveURL(/\/createAccount/);
  });

  test('createAccount bounces a signed-out visitor back to signup', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/createAccount');
    await expect(page).toHaveURL(/\/signup/);
  });

  test('offers Google as an alternative on both auth pages', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/signup');
    await expect(page.getByRole('button', { name: /Sign Up with Google/i })).toBeVisible();

    await gotoHydrated(page, '/login');
    await expect(page.getByRole('button', { name: /Log In with Google/i })).toBeVisible();
  });

  test('links between login and signup both ways', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/login');
    await page.getByRole('link', { name: 'Sign up' }).click();
    await expect(page.getByRole('heading', { name: 'Sign Up' })).toBeVisible();

    await page.getByRole('link', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Log In' })).toBeVisible();
  });

  test('an existing user can still be created directly for other specs', async () => {
    const created = await createTestUser({ name: 'Seeded Cook' });
    const snap = await adminDb.doc(`users/${created.uid}`).get();
    expect(snap.data()?.name).toBe('Seeded Cook');
  });
});
