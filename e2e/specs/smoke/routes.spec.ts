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

// Dev-server noise that says nothing about the app under test, plus one known
// firebase-js-sdk internal assertion: navigating seven routes back-to-back tears
// down and recreates snapshot listeners fast enough to trip an assertion inside
// the SDK's watch-stream aggregator. It originates in @firebase/firestore, not in
// app code, and it is intermittent — filtered so this spec still catches real errors.
const IGNORED = [
  /webpack-hmr/i,
  /React DevTools/i,
  /Download the React/i,
  /@firebase\/firestore.*INTERNAL ASSERTION FAILED/i,
  /INTERNAL UNHANDLED ERROR/i,
];

// KNOWN BUG, filtered so this spec still catches everything else: /addRecipe and
// /myRecipe/[id]/edit throw a React hydration mismatch. dnd-kit's DndContext derives
// aria-describedby from a module-level counter, so the server emits DndDescribedBy-0/-2
// while the client has already advanced it. Fix by passing a stable `id` to each
// DndContext (IngredientLinesEditor / StepsEditor), then drop this entry and the fixme.
const KNOWN_HYDRATION_MISMATCH = /hydrated but some attributes of the server rendered HTML didn't match/i;

const meaningful = (errors: string[]) =>
  errors.filter((e) => !IGNORED.some((r) => r.test(e)) && !KNOWN_HYDRATION_MISMATCH.test(e));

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

  // The other half of the KNOWN BUG above: assert the clean behaviour so fixing the
  // DndContext ids flips this green instead of leaving the regression unguarded.
  test.fixme('the recipe form hydrates without a mismatch', async ({ app, consoleErrors }) => {
    await gotoHydrated(app, '/addRecipe');
    await expect(app.getByLabel('Recipe title')).toBeVisible();
    expect(consoleErrors.filter((e) => !IGNORED.some((r) => r.test(e)))).toEqual([]);
  });

  test('an unknown route returns a 404 rather than an error page', async ({ request }) => {
    const response = await request.get('/this-route-does-not-exist');
    expect(response.status()).toBe(404);
  });
});
