import { expect, gotoHydrated, test } from '../../support/test';

const SIGNED_IN_ROUTES = [
  '/browse',
  '/savedRecipes',
  '/mealPlanner',
  '/myGroceryLists',
  '/addGroceryList',
  '/myFamily',
  '/addRecipe',
];

const PUBLIC_ROUTES = ['/', '/browse', '/login', '/signup', '/forgotPassword'];

// Dev-server noise that says nothing about the app under test.
const IGNORED = [/webpack-hmr/i, /React DevTools/i, /Download the React/i];
const meaningful = (errors: string[]) => errors.filter((e) => !IGNORED.some((r) => r.test(e)));

test.describe('Route smoke', () => {
  test('every signed-in route renders without a console error', async ({ app, consoleErrors }) => {
    for (const route of SIGNED_IN_ROUTES) {
      await gotoHydrated(app, route);
      await expect(app.locator('body')).not.toBeEmpty();
    }
    expect(meaningful(consoleErrors)).toEqual([]);
  });

  test('every public route renders without a console error', async ({
    page,
    stubs,
    consoleErrors,
  }) => {
    void stubs;
    for (const route of PUBLIC_ROUTES) {
      await gotoHydrated(page, route);
      await expect(page.locator('body')).not.toBeEmpty();
    }
    expect(meaningful(consoleErrors)).toEqual([]);
  });

  test('the nav reaches every signed-in page', async ({ app }) => {
    const links: [string, RegExp][] = [
      ['Saved Recipes', /\/savedRecipes/],
      ['Meal Planner', /\/mealPlanner/],
      ['My Grocery Lists', /\/myGroceryLists/],
      ['My Family', /\/myFamily/],
      ['Browse Recipes', /\/browse/],
    ];

    for (const [label, url] of links) {
      await app.getByRole('link', { name: label }).first().click();
      await expect(app).toHaveURL(url);
    }
  });

  test('an unknown route returns a 404 rather than an error page', async ({ request }) => {
    const response = await request.get('/this-route-does-not-exist');
    expect(response.status()).toBe(404);
  });
});
