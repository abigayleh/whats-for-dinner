import { randomUUID } from 'node:crypto';
import { expect, gotoHydrated, signIn, test } from '../../support/test';
import { adminDb, type TestUser } from '../../support/emulator';

/** Mints the reset token the real POST would have emailed. */
async function seedResetToken(user: TestUser, overrides: Record<string, unknown> = {}) {
  const resetToken = randomUUID();
  await adminDb.collection('passwordUpdate').add({
    email: user.email,
    userId: user.uid,
    resetToken,
    used: false,
    expiresAtMs: Date.now() + 60 * 60 * 1000,
    ...overrides,
  });
  return resetToken;
}

test.describe('Password reset', () => {
  test('requesting a link confirms without leaking whether the account exists', async ({
    page,
    user,
    stubs,
  }) => {
    await gotoHydrated(page, '/forgotPassword');
    await page.getByLabel('Email').fill(user.email);
    await page.getByRole('button', { name: 'Send Reset Link' }).click();

    await expect(
      page.getByText('If an account exists for that email, a reset link has been sent.')
    ).toBeVisible();
    expect(stubs.passwordResets).toEqual([{ email: user.email }]);
  });

  test('a valid token lets the user set a new password and log in with it', async ({
    page,
    user,
    stubs,
  }) => {
    void stubs;
    const token = await seedResetToken(user);
    const newPassword = 'brand-new-password-1';

    await gotoHydrated(page, `/newPassword?token=${token}`);
    await expect(page.getByRole('heading', { name: 'Set New Password' })).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue(user.email);

    await page.getByLabel('New Password').fill(newPassword);
    await page.getByLabel('Confirm Password').fill(newPassword);
    await page.getByRole('button', { name: 'Update Password' }).click();

    await expect(page.getByText(/Password updated successfully/)).toBeVisible();
    await page.waitForURL('**/login');

    await signIn(page, { email: user.email, password: newPassword });
  });

  test('a used token is refused', async ({ page, user, stubs }) => {
    void stubs;
    const token = await seedResetToken(user, { used: true });
    await gotoHydrated(page, `/newPassword?token=${token}`);
    await expect(page.getByText('This token has already been used')).toBeVisible();
  });

  test('an expired token is refused', async ({ page, user, stubs }) => {
    void stubs;
    const token = await seedResetToken(user, { expiresAtMs: Date.now() - 1000 });
    await gotoHydrated(page, `/newPassword?token=${token}`);
    await expect(page.getByText('This token has expired')).toBeVisible();
  });

  test('an unknown token is refused', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, `/newPassword?token=${randomUUID()}`);
    await expect(page.getByText('Invalid token')).toBeVisible();
  });

  test('a missing token is refused', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/newPassword');
    await expect(page.getByText('Missing reset token.')).toBeVisible();
  });

  test('rejects a short new password before calling the API', async ({ page, user, stubs }) => {
    void stubs;
    const token = await seedResetToken(user);
    await gotoHydrated(page, `/newPassword?token=${token}`);

    await page.getByLabel('New Password').fill('short');
    await page.getByLabel('Confirm Password').fill('short');
    await page.getByRole('button', { name: 'Update Password' }).click();

    await expect(page.getByText('Password must be at least 6 characters.')).toBeVisible();
  });

  // BUG: newPassword/page.tsx renders the form under `!loading && !error`, but the
  // same `error` state carries client-side validation messages. So a too-short or
  // mismatched password destroys the form and the only way forward is requesting a
  // brand new reset email. Fix by separating link-invalid from input-invalid, then
  // drop the fixme.
  test.fixme('lets the user correct a rejected password without a new link', async ({
    page,
    user,
    stubs,
  }) => {
    void stubs;
    const token = await seedResetToken(user);
    await gotoHydrated(page, `/newPassword?token=${token}`);

    await page.getByLabel('New Password').fill('short');
    await page.getByLabel('Confirm Password').fill('short');
    await page.getByRole('button', { name: 'Update Password' }).click();
    await expect(page.getByText('Password must be at least 6 characters.')).toBeVisible();

    await page.getByLabel('New Password').fill('long-enough-password');
    await page.getByLabel('Confirm Password').fill('long-enough-password');
    await page.getByRole('button', { name: 'Update Password' }).click();
    await expect(page.getByText(/Password updated successfully/)).toBeVisible();
  });

  test('the login page links to the reset flow', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('heading', { name: 'Forgot Password' })).toBeVisible();
  });
});
