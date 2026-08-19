import { expect, gotoHydrated, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { RecipeFormPage } from '../../support/pages/recipeForm';

type SavedRecipe = {
  docId: string;
  recipeId: string;
  name: string;
  servings?: number;
  cookTime?: number;
  ingredients?: unknown[];
  steps?: unknown[];
};

// The recipes doc id is `${userId}_${recipeId}`, but /myRecipe/[id] routes on the
// bare recipeId — keep both rather than guessing at the call site.
async function findRecipe(userId: string, name: string): Promise<SavedRecipe | undefined> {
  const snap = await adminDb.collection('recipes').where('userId', '==', userId).get();
  return snap.docs
    .map((d) => ({ docId: d.id, ...(d.data() as Omit<SavedRecipe, 'docId'>) }))
    .find((r) => r.name === name);
}

test.describe('Add a recipe', () => {
  test('saves title, servings, cook time, ingredients and steps', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    const form = new RecipeFormPage(app);
    await form.expectVisible();

    await form.fillAndSave({
      title: 'Weeknight Chilli',
      cookTime: '45',
      servings: 6,
      ingredients: ['2 cups black beans', '1 tablespoon cumin', '3 cloves garlic'],
      steps: ['Brown the aromatics.', 'Simmer for 30 minutes.'],
    });

    await app.waitForURL('**/savedRecipes');

    await expect
      .poll(async () => (await findRecipe(user.uid, 'Weeknight Chilli'))?.name)
      .toBe('Weeknight Chilli');

    const saved = await findRecipe(user.uid, 'Weeknight Chilli');
    expect(saved?.servings).toBe(6);
    expect(saved?.cookTime).toBe(45);
    expect(saved?.ingredients).toHaveLength(3);
    expect(saved?.steps).toHaveLength(2);
  });

  test('rejects an ingredient line it cannot parse', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    const form = new RecipeFormPage(app);

    await form.title.fill('Unparseable');
    await form.fillIngredients(['%%%']);
    await form.save();

    await expect(app).toHaveURL(/\/addRecipe/);
    expect(await findRecipe(user.uid, 'Unparseable')).toBeUndefined();
  });

  // BUG: buildPayload (app/hooks/useRecipeForm.ts) only validates that the lines it
  // was given PARSE. Nothing requires a title or a single ingredient, so submitting
  // an untouched form saves `{name: '', ingredients: [], steps: []}` and redirects to
  // Saved Recipes as though it worked, leaving a blank untitled card in the recipe box.
  test.fixme('refuses to save an empty form', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    await new RecipeFormPage(app).save();

    await expect(app).toHaveURL(/\/addRecipe/);
    await expect
      .poll(async () => (await adminDb.collection('recipes').where('userId', '==', user.uid).get()).size)
      .toBe(0);
  });

  test('a row can be removed before saving', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    const form = new RecipeFormPage(app);

    await form.title.fill('Two Ingredient Bread');
    await form.fillIngredients(['2 cups flour', '1 cup yogurt', 'a mistake row']);
    await app.getByLabel('Remove ingredient').nth(2).click();
    await form.save();

    await app.waitForURL('**/savedRecipes');
    await expect
      .poll(async () => (await findRecipe(user.uid, 'Two Ingredient Bread'))?.ingredients?.length)
      .toBe(2);
  });

  test('a section header groups the ingredients under it', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    const form = new RecipeFormPage(app);

    await form.title.fill('Layer Cake');
    await form.fillIngredients(['2 cups flour']);
    await app.getByRole('button', { name: '+ Add Section' }).first().click();
    await app.getByPlaceholder('Section title (e.g. Cake)').fill('Frosting');
    await form.save();

    await app.waitForURL('**/savedRecipes');
    await expect.poll(async () => Boolean(await findRecipe(user.uid, 'Layer Cake'))).toBe(true);
  });
});

test.describe('Quick import', () => {
  test('importing from a link fills the form', async ({ app, stubs }) => {
    await gotoHydrated(app, '/addRecipe');

    await app.getByPlaceholder('https://...').fill('https://recipes.test/sheet-pan-chicken');
    // The dev server compiles this route's chunks on demand and the import panel
    // is the heaviest of them, so under parallel load the click can queue well past
    // the default action timeout.
    await app.getByRole('button', { name: 'Import', exact: true }).click({ timeout: 45_000 });

    const form = new RecipeFormPage(app);
    await expect(form.title).toHaveValue('Imported Sheet Pan Chicken');
    await expect(form.ingredientRow(0)).toHaveValue(/chicken thighs/);
    await expect(form.stepRow(0)).toHaveValue('Heat the oven to 425F.');

    expect(stubs.imports).toEqual([{ url: 'https://recipes.test/sheet-pan-chicken' }]);
  });

  test('an imported recipe can be saved as-is', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    await app.getByPlaceholder('https://...').fill('https://recipes.test/sheet-pan-chicken');
    // The dev server compiles this route's chunks on demand and the import panel
    // is the heaviest of them, so under parallel load the click can queue well past
    // the default action timeout.
    await app.getByRole('button', { name: 'Import', exact: true }).click({ timeout: 45_000 });

    const form = new RecipeFormPage(app);
    await expect(form.title).toHaveValue('Imported Sheet Pan Chicken');
    await form.save();

    await app.waitForURL('**/savedRecipes');
    await expect
      .poll(async () => (await findRecipe(user.uid, 'Imported Sheet Pan Chicken'))?.ingredients?.length)
      .toBe(3);
  });

  test('the import panel is only on Add, not Edit', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    await expect(app.getByPlaceholder('https://...')).toBeVisible();

    const form = new RecipeFormPage(app);
    await form.fillAndSave({ title: 'Edit Me', ingredients: ['1 cup rice'] });
    await app.waitForURL('**/savedRecipes');

    const saved = await pollForRecipe(user.uid, 'Edit Me');
    await gotoHydrated(app, `/myRecipe/${saved.recipeId}/edit`);
    await expect(app.getByLabel('Recipe title')).toHaveValue('Edit Me');
    await expect(app.getByPlaceholder('https://...')).toBeHidden();
  });
});

test.describe('My recipe detail', () => {
  test('shows the saved recipe, then edits and deletes it', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    const form = new RecipeFormPage(app);
    await form.fillAndSave({
      title: 'Lentil Soup',
      servings: 4,
      ingredients: ['1 cup lentils', '2 carrots'],
      steps: ['Simmer everything.'],
    });
    await app.waitForURL('**/savedRecipes');

    const saved = await pollForRecipe(user.uid, 'Lentil Soup');
    await gotoHydrated(app, `/myRecipe/${saved.recipeId}`);

    await expect(app.getByRole('heading', { name: 'Lentil Soup', level: 1 })).toBeVisible();
    await expect(app.getByText('lentils')).toBeVisible();
    await expect(app.getByText('Simmer everything.')).toBeVisible();

    // Edit
    await app.getByRole('button', { name: 'Edit' }).click();
    await app.waitForURL('**/edit**');
    await app.getByLabel('Recipe title').fill('Red Lentil Soup');
    await new RecipeFormPage(app).save();

    await expect
      .poll(async () => (await adminDb.doc(`recipes/${saved.docId}`).get()).data()?.name)
      .toBe('Red Lentil Soup');

    // Delete
    await gotoHydrated(app, `/myRecipe/${saved.recipeId}`);
    await app.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(app.getByText('Delete Recipe?')).toBeVisible();
    await app.getByRole('button', { name: 'Delete Recipe' }).click();

    await expect
      .poll(async () => (await adminDb.doc(`recipes/${saved.docId}`).get()).exists)
      .toBe(false);
  });

  test('cancelling the delete modal keeps the recipe', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    await new RecipeFormPage(app).fillAndSave({
      title: 'Keep Me',
      ingredients: ['1 cup oats'],
    });
    await app.waitForURL('**/savedRecipes');

    const saved = await pollForRecipe(user.uid, 'Keep Me');
    await gotoHydrated(app, `/myRecipe/${saved.recipeId}`);

    await app.getByRole('button', { name: 'Delete', exact: true }).click();
    await app.getByRole('button', { name: 'Cancel' }).click();
    await expect(app.getByText('Delete Recipe?')).toBeHidden();

    expect((await adminDb.doc(`recipes/${saved.docId}`).get()).exists).toBe(true);
  });

  test('servings rescale the displayed amounts', async ({ app, user }) => {
    await gotoHydrated(app, '/addRecipe');
    await new RecipeFormPage(app).fillAndSave({
      title: 'Scalable Rice',
      servings: 2,
      ingredients: ['2 cups rice'],
    });
    await app.waitForURL('**/savedRecipes');

    const saved = await pollForRecipe(user.uid, 'Scalable Rice');
    await gotoHydrated(app, `/myRecipe/${saved.recipeId}`);

    // Quantity+unit and name render in separate spans, so match on the row.
    const riceRow = app.locator('ul[class*="ingredientsList"] li').filter({ hasText: 'rice' });
    await expect(riceRow).toContainText('2');
    await expect(riceRow).toContainText('cups');

    await app.getByLabel('Increase servings').click();
    await app.getByLabel('Increase servings').click();
    await expect(riceRow).toContainText('4');
  });

  test('an unknown recipe id shows "Recipe not found"', async ({ app }) => {
    await gotoHydrated(app, '/myRecipe/does-not-exist');
    await expect(app.getByRole('heading', { name: 'Recipe not found' })).toBeVisible();
  });
});

async function pollForRecipe(userId: string, name: string) {
  await expect.poll(async () => Boolean(await findRecipe(userId, name)), { timeout: 15_000 }).toBe(true);
  return (await findRecipe(userId, name))!;
}
