import { expect, gotoHydrated, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { GroceryListsPage } from '../../support/pages/groceryLists';

/**
 * Runs only under the "mobile" Playwright project (see testMatch in
 * playwright.config.ts). components/Menu.tsx renders a separate drawer at narrow
 * widths that the desktop project never touches.
 */

// Scoped by its close button: bare locator('aside') also matched the Saved Recipes rail.
const drawer = (page: Parameters<typeof gotoHydrated>[0]) =>
  page.locator('aside').filter({ has: page.getByLabel('Close navigation menu') });

test.describe('Mobile navigation', () => {
  test('the drawer opens, navigates and closes', async ({ app }) => {
    await gotoHydrated(app, '/browse');

    await expect(drawer(app)).toHaveAttribute('aria-hidden', 'true');
    await app.getByLabel('Open navigation menu').click();
    await expect(drawer(app)).toHaveAttribute('aria-hidden', 'false');

    await drawer(app).getByRole('link', { name: 'Saved Recipes' }).click();
    await expect(app).toHaveURL(/\/savedRecipes/);
    await expect(drawer(app)).toHaveAttribute('aria-hidden', 'true');
  });

  test('the close button dismisses the drawer', async ({ app }) => {
    await gotoHydrated(app, '/browse');

    await app.getByLabel('Open navigation menu').click();
    await expect(drawer(app)).toHaveAttribute('aria-hidden', 'false');

    await app.getByLabel('Close navigation menu').click();
    await expect(drawer(app)).toHaveAttribute('aria-hidden', 'true');
  });

  test('signed out, the drawer offers Browse and Login only', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/browse');
    await page.getByLabel('Open navigation menu').click();

    const nav = drawer(page);
    await expect(nav.getByRole('link', { name: 'Browse Recipes' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Login' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Meal Planner' })).toHaveCount(0);
  });
});

test.describe('Mobile layouts', () => {
  test('the recipe grid renders on a narrow viewport', async ({ app }) => {
    await gotoHydrated(app, '/browse');
    await expect(app.getByTestId('recipe-card').first()).toBeVisible();
  });

  test('a grocery list can be expanded and edited on mobile', async ({ app, user }) => {
    const ref = await adminDb.collection('groceryLists').add({
      userId: user.uid,
      name: 'Weekly Shop',
      items: [{ name: 'Milk', checked: false }],
      createdAt: new Date().toISOString(),
    });

    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.itemField(0).fill('Oat milk');
    await page.itemField(0).blur();

    await expect
      .poll(async () => {
        const items = ((await adminDb.doc(`groceryLists/${ref.id}`).get()).data()?.items ??
          []) as { name: string }[];
        return items.map((i) => i.name);
      })
      .toEqual(['Oat milk']);
  });

  test('the recipe picker opens full screen from the meal planner', async ({ app }) => {
    await gotoHydrated(app, '/mealPlanner');
    await expect(app.getByRole('heading', { name: 'Weekly Meal Planner' })).toBeVisible();
    await expect(app.getByTestId('meal-cell').first()).toBeVisible();
  });

  test('no route scrolls horizontally', async ({ app }) => {
    for (const route of ['/browse', '/savedRecipes', '/mealPlanner', '/myGroceryLists', '/myFamily']) {
      await gotoHydrated(app, route);

      // Measured by actually trying to scroll, not by scrollWidth: the closed nav
      // drawer is position:fixed off to the right, which inflates scrollWidth by its
      // 320px without making the page scrollable.
      const scrolledTo = await app.evaluate(() => {
        window.scrollTo(9999, 0);
        const x = window.scrollX;
        window.scrollTo(0, 0);
        return x;
      });
      expect(scrolledTo, `${route} scrolls horizontally by ${scrolledTo}px`).toBe(0);
    }
  });
});
