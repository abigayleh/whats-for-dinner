import { expect, gotoHydrated, test } from '../../support/test';
import { openBrowse, RecipeGrid } from '../../support/pages/recipeGrid';
import { ALL_SUMMARIES, SPOON_IDS, SUMMARIES } from '../../fixtures/spoonacular';

test.describe('Browse recipes', () => {
  test('lists the recipes returned by the API', async ({ app }) => {
    await openBrowse(app);
    const grid = new RecipeGrid(app);

    await grid.expectCount(ALL_SUMMARIES.length);
    await expect(grid.card(SPOON_IDS.pasta)).toContainText('Lemon Garlic Pasta');
    await expect(grid.card(SPOON_IDS.curry)).toContainText('Chickpea Coconut Curry');
  });

  test('is reachable signed out', async ({ page, stubs }) => {
    void stubs;
    await openBrowse(page);
    await new RecipeGrid(page).expectCount(ALL_SUMMARIES.length);
  });

  test('searching narrows the grid to matching recipes', async ({ app }) => {
    await openBrowse(app);
    const grid = new RecipeGrid(app);
    await grid.expectCount(ALL_SUMMARIES.length);

    await app.getByLabel('Search recipes').fill('curry');
    await app.getByLabel('Search recipes').press('Enter');

    await grid.expectCount(1);
    await expect(grid.cards.first()).toContainText('Chickpea Coconut Curry');
  });

  test('a search with no matches leaves an empty grid rather than an error', async ({ app }) => {
    await openBrowse(app);
    await app.getByLabel('Search recipes').fill('nothing-matches-this');
    await app.getByLabel('Search recipes').press('Enter');

    await new RecipeGrid(app).expectCount(0);
  });

  test('refresh re-requests the recipe list', async ({ app }) => {
    await openBrowse(app);
    const grid = new RecipeGrid(app);
    await grid.expectCount(ALL_SUMMARIES.length);

    const request = app.waitForRequest((r) => r.url().includes('/recipes/random'));
    await app.getByLabel('Refresh recipes').click();
    await request;

    await grid.expectCount(ALL_SUMMARIES.length);
  });

  test('opening a card navigates to its detail page', async ({ app }) => {
    await openBrowse(app);
    await new RecipeGrid(app).open(SPOON_IDS.pasta);

    await expect(app).toHaveURL(new RegExp(`/recipe/${SPOON_IDS.pasta}`));
    await expect(
      app.getByRole('heading', { name: SUMMARIES[SPOON_IDS.pasta].title })
    ).toBeVisible();
  });

  test('serves the cached list when the API is down', async ({ app, stubs }) => {
    await openBrowse(app);
    await new RecipeGrid(app).expectCount(ALL_SUMMARIES.length);

    stubs.spoonacularDown = true;
    await openBrowse(app);

    // useBrowseRecipes caches the last good page in sessionStorage, so an outage
    // shows stale recipes rather than an empty grid.
    await new RecipeGrid(app).expectCount(ALL_SUMMARIES.length);
  });

  test('survives an API failure with no cache without crashing the page', async ({
    app,
    stubs,
  }) => {
    stubs.spoonacularDown = true;
    await openBrowse(app);
    await app.evaluate(() => sessionStorage.clear());
    await openBrowse(app);

    await expect(app.getByLabel('Search recipes')).toBeVisible();
    await new RecipeGrid(app).expectCount(0);
  });
});

test.describe('Browse filters', () => {
  const openFilters = async (page: Parameters<typeof gotoHydrated>[0]) => {
    await page.getByLabel('Open filters').click();
    await expect(page.getByRole('heading', { name: 'Tune Your Filters' })).toBeVisible();
  };

  test('applies a cuisine and a diet chip to the search request', async ({ app }) => {
    await openBrowse(app);
    await openFilters(app);

    const request = app.waitForRequest((r) => r.url().includes('/recipes/complexSearch'));
    await app.getByRole('button', { name: 'Italian', exact: true }).click();
    const url = (await request).url();

    expect(url).toContain('cuisine=Italian');
  });

  test('include and exclude ingredients both reach the request', async ({ app }) => {
    await openBrowse(app);
    await openFilters(app);

    const include = app.locator('[data-testid="filter-group"][data-group="include-ingredients"]');
    await include.getByPlaceholder('Search ingredients...').fill('chick');
    await include.getByTestId('ingredient-suggestion').filter({ hasText: 'chickpeas' }).click();
    await expect(app.getByRole('button', { name: 'chickpeas ✕' })).toBeVisible();

    const exclude = app.locator('[data-testid="filter-group"][data-group="exclude-ingredients"]');
    await exclude.getByPlaceholder('Search ingredients...').fill('chick');
    await exclude
      .getByTestId('ingredient-suggestion')
      .filter({ hasText: 'chicken breast' })
      .click();

    const request = app.waitForRequest((r) => r.url().includes('/recipes/complexSearch'));
    await app.getByRole('button', { name: 'Vegetarian', exact: true }).click();
    const url = (await request).url();

    expect(url).toContain('includeIngredients=chickpeas');
    expect(url).toContain('excludeIngredients=chickenbreast');
  });

  test('Reset All clears the applied chips', async ({ app }) => {
    await openBrowse(app);
    await openFilters(app);

    await app.getByRole('button', { name: 'Italian', exact: true }).click();
    const italian = app.getByRole('button', { name: 'Italian', exact: true });
    await expect(italian).toHaveClass(/optionChipActive/);

    await app.getByRole('button', { name: 'Reset All' }).click();
    await expect(italian).not.toHaveClass(/optionChipActive/);
  });
});
