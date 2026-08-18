import { expect, gotoHydrated, signIn, test } from '../../support/test';
import { createTestUser } from '../../support/emulator';

test.describe('Login', () => {
  test('signs in an existing user and lands on Browse', async ({ page, user, stubs }) => {
    void stubs;
    await signIn(page, user);
    await expect(page).toHaveURL(/\/browse/);
  });

  test('a wrong password leaves the user on the login page', async ({ page, user, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/login');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill('definitely-not-the-password');
    await page.getByRole('button', { name: 'Log In', exact: true }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Log In' })).toBeVisible();
  });

  test('logging out returns the nav to its signed-out state', async ({ app }) => {
    await app.getByRole('button', { name: 'Logout' }).first().click();
    await expect(app.getByRole('link', { name: 'Login' }).first()).toBeVisible();
  });

  test('signed-out visitors get Browse only; the rest of the nav is disabled', async ({
    page,
    stubs,
  }) => {
    void stubs;
    await gotoHydrated(page, '/browse');

    await expect(page.getByRole('link', { name: 'Browse Recipes' }).first()).toBeVisible();
    for (const label of ['Saved Recipes', 'Meal Planner', 'My Grocery Lists', 'My Family']) {
      await expect(page.getByRole('link', { name: label })).toHaveCount(0);
      await expect(page.locator('[aria-disabled="true"]', { hasText: label }).first()).toBeVisible();
    }
  });

  test('two users are isolated from each other', async ({ page, stubs }) => {
    void stubs;
    const [a, b] = await Promise.all([createTestUser(), createTestUser()]);
    expect(a.uid).not.toBe(b.uid);

    await signIn(page, a);
    await page.getByRole('button', { name: 'Logout' }).first().click();
    await signIn(page, b);
    await expect(page).toHaveURL(/\/browse/);
  });
});
