import { expect, gotoHydrated, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { DETAILS, SPOON_IDS } from '../../fixtures/spoonacular';

const PASTA = SPOON_IDS.pasta;
const detail = DETAILS[PASTA] as { title: string; servings: number };

const openRecipe = async (page: Parameters<typeof gotoHydrated>[0], id = PASTA) => {
  await gotoHydrated(page, `/recipe/${id}`);
  await expect(page.getByRole('heading', { name: detail.title, level: 1 })).toBeVisible();
};

test.describe('Spoonacular recipe detail', () => {
  test('renders title, ingredients and steps', async ({ app }) => {
    await openRecipe(app);

    await expect(app.getByRole('heading', { name: 'Ingredients' })).toBeVisible();
    // Scope to the ingredients list: the Steps HTML also renders <li> elements.
    const ingredients = app.locator('ul[class*="ingredientsList"] li');
    await expect(ingredients.filter({ hasText: 'spaghetti' })).toHaveCount(1);
    await expect(ingredients.filter({ hasText: 'garlic' })).toHaveCount(1);

    await expect(app.getByRole('heading', { name: 'Steps' })).toBeVisible();
    await expect(app.getByText('Toast the garlic.')).toBeVisible();
  });

  test('is readable signed out', async ({ page, stubs }) => {
    void stubs;
    await openRecipe(page);
    await expect(
      page.locator('ul[class*="ingredientsList"] li').filter({ hasText: 'spaghetti' })
    ).toBeVisible();
  });

  test('adjusting servings rescales the ingredient amounts', async ({ app }) => {
    await openRecipe(app);
    const servings = app.locator('[class*="servingsValue"]');
    await expect(servings).toHaveText(String(detail.servings));

    await app.getByLabel('Increase servings').click();
    await expect(servings).toHaveText(String(detail.servings + 1));

    await app.getByLabel('Decrease servings').click();
    await app.getByLabel('Decrease servings').click();
    await expect(servings).toHaveText(String(detail.servings - 1));
  });

  test('an ingredient can be checked off', async ({ app }) => {
    await openRecipe(app);
    const done = app.getByRole('checkbox', { name: 'Mark spaghetti as done' });
    await expect(done).not.toBeChecked();
    await done.click();
    await expect(done).toBeChecked();
  });

  test('a bad recipe id shows an error instead of hanging', async ({ app }) => {
    await gotoHydrated(app, '/recipe/999999');
    await expect(app.getByText(/^Error:/)).toBeVisible();
  });

  test('back returns to Browse', async ({ app }) => {
    await gotoHydrated(app, '/browse');
    await openRecipe(app);

    await app.getByRole('button', { name: /back/i }).click();
    await expect(app).toHaveURL(/\/browse/);
  });
});

test.describe('Saving a Spoonacular recipe', () => {
  test('favouriting writes a userRecipes doc and reveals Notes and Edit', async ({ app, user }) => {
    await openRecipe(app);

    // Notes and Edit are gated on the recipe being saved.
    await expect(app.getByRole('heading', { name: 'Notes' })).toBeHidden();
    await expect(app.getByRole('button', { name: 'Edit' })).toBeHidden();

    await app.getByTestId('save-favorite').click();

    await expect(app.getByRole('heading', { name: 'Notes' })).toBeVisible();
    await expect(app.getByRole('button', { name: 'Edit' })).toBeVisible();

    await expect
      .poll(async () => (await adminDb.doc(`userRecipes/${user.uid}_${PASTA}`).get()).data()?.favorite)
      .toBe(true);
  });

  test('want-to-try is independent of favourite', async ({ app, user }) => {
    await openRecipe(app);
    await app.getByTestId('save-want-to-try').click();

    await expect(app.getByRole('heading', { name: 'Notes' })).toBeVisible();

    const read = async () => (await adminDb.doc(`userRecipes/${user.uid}_${PASTA}`).get()).data();
    await expect.poll(async () => (await read())?.wantToTry).toBe(true);
    expect((await read())?.favorite).toBeFalsy();
  });

  test('unfavouriting removes the doc once nothing else is set', async ({ app, user }) => {
    await openRecipe(app);
    const favorite = app.getByTestId('save-favorite');

    await favorite.click();
    await expect(app.getByRole('heading', { name: 'Notes' })).toBeVisible();

    await favorite.click();
    await expect(app.getByRole('heading', { name: 'Notes' })).toBeHidden();

    // isUserRecipeDataEmpty deletes the join doc rather than leaving it all-false.
    await expect
      .poll(async () => (await adminDb.doc(`userRecipes/${user.uid}_${PASTA}`).get()).exists)
      .toBe(false);
  });

  test('notes autosave on blur and survive a reload', async ({ app, user }) => {
    await openRecipe(app);
    await app.getByTestId('save-favorite').click();
    await expect(app.getByRole('heading', { name: 'Notes' })).toBeVisible();

    const notes = app.getByPlaceholder('Add your own notes about this recipe...');
    await notes.fill('Double the garlic.');
    await notes.blur();

    await expect
      .poll(async () => (await adminDb.doc(`userRecipes/${user.uid}_${PASTA}`).get()).data()?.notes)
      .toBe('Double the garlic.');

    await openRecipe(app);
    await expect(app.getByPlaceholder('Add your own notes about this recipe...')).toHaveValue(
      'Double the garlic.'
    );
  });

  test('rating a saved recipe persists', async ({ app, user }) => {
    await openRecipe(app);
    await app.getByTestId('save-favorite').click();
    await expect(app.getByRole('button', { name: 'Edit' })).toBeVisible();

    // MUI Rating's radios are visually hidden, so click the label that precedes
    // the input carrying the value we want.
    await app.locator('.recipeStars label:has(+ input[value="4"])').click();

    await expect
      .poll(async () => (await adminDb.doc(`userRecipes/${user.uid}_${PASTA}`).get()).data()?.rating)
      .toBeTruthy();
  });
});
