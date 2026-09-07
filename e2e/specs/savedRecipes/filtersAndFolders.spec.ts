import { expect, gotoHydrated, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { SavedRecipesPage } from '../../support/pages/savedRecipes';
import { RecipeFormPage } from '../../support/pages/recipeForm';
import { SPOON_IDS } from '../../fixtures/spoonacular';

/** Seeds a custom recipe straight into Firestore — the form has its own specs. */
async function seedMyRecipe(userId: string, name: string, order = 0) {
  const recipeId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await adminDb.doc(`recipes/${userId}_${recipeId}`).set({
    userId,
    recipeId,
    name,
    servings: 2,
    cookTime: null,
    imageUrl: '',
    ingredients: [{ quantity: 1, measurement: 'cup', name: 'flour' }],
    ingredientSections: [],
    steps: [],
    order,
  });
  return recipeId;
}

async function seedFolder(userId: string, name: string, order = 0) {
  const ref = await adminDb.collection('folders').add({ name, userId, order, recipes: [] });
  return ref.id;
}

async function seedSavedSpoonacular(userId: string, recipeId: string, fields: Record<string, unknown>) {
  await adminDb.doc(`userRecipes/${userId}_${recipeId}`).set({ userId, recipeId, ...fields });
}

test.describe('Saved Recipes filtering', () => {
  test('All Recipes shows both custom and saved Spoonacular recipes', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    await seedSavedSpoonacular(user.uid, SPOON_IDS.pasta, { favorite: true, favoriteOrder: 0 });

    const page = new SavedRecipesPage(app);
    await page.open();

    await expect(page.grid.cardByTitle('My Chilli')).toBeVisible();
    await expect(page.grid.cardByTitle('Lemon Garlic Pasta')).toBeVisible();
  });

  test('the three core tabs are mutually exclusive', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    await seedSavedSpoonacular(user.uid, SPOON_IDS.pasta, { favorite: true, favoriteOrder: 0 });
    await seedSavedSpoonacular(user.uid, SPOON_IDS.curry, { wantToTry: true, wantToTryOrder: 0 });

    const page = new SavedRecipesPage(app);
    await page.open();

    await page.selectTab('My Recipes');
    await expect(page.grid.cardByTitle('My Chilli')).toBeVisible();
    await expect(page.grid.cardByTitle('Lemon Garlic Pasta')).toHaveCount(0);

    await page.selectTab('Favorites');
    expect(await page.isTabActive('My Recipes')).toBe(false);
    await expect(page.grid.cardByTitle('Lemon Garlic Pasta')).toBeVisible();
    await expect(page.grid.cardByTitle('Chickpea Coconut Curry')).toHaveCount(0);

    await page.selectTab('Want to Try');
    expect(await page.isTabActive('Favorites')).toBe(false);
    await expect(page.grid.cardByTitle('Chickpea Coconut Curry')).toBeVisible();
  });

  test('clicking the active tab off falls back to All Recipes', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    const page = new SavedRecipesPage(app);
    await page.open();

    await page.selectTab('My Recipes');
    await expect(page.grid.cardByTitle('My Chilli')).toBeVisible();

    // Deselecting the last filter used to leave an empty page produced by an ordinary click.
    await page.toggleTab('My Recipes');
    expect(await page.isTabActive('My Recipes')).toBe(false);
    expect(await page.isTabActive('All Recipes')).toBe(true);
    await expect(page.grid.cardByTitle('My Chilli')).toBeVisible();
  });

  test('a core tab and a folder combine as an intersection', async ({ app, user }) => {
    const inBoth = await seedMyRecipe(user.uid, 'In Both');
    await seedMyRecipe(user.uid, 'Only My Recipes');
    const folderId = await seedFolder(user.uid, 'Dinners');
    await adminDb.doc(`folders/${folderId}`).update({
      recipes: [{ recipeId: inBoth, isMyRecipe: true }],
    });

    const page = new SavedRecipesPage(app);
    await page.open();

    await page.selectTab('My Recipes');
    await expect(page.grid.cardByTitle('Only My Recipes')).toBeVisible();

    await page.selectFolder('Dinners');
    await expect(page.grid.cardByTitle('In Both')).toBeVisible();
    await expect(page.grid.cardByTitle('Only My Recipes')).toHaveCount(0);
  });

  test('the selection survives a reload', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    const page = new SavedRecipesPage(app);
    await page.open();

    await page.selectTab('Favorites');
    await gotoHydrated(app, '/savedRecipes');

    await expect
      .poll(async () => page.isTabActive('Favorites'))
      .toBe(true);
  });

  test('search narrows by recipe name and by ingredient', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    await seedMyRecipe(user.uid, 'Banana Bread');

    const page = new SavedRecipesPage(app);
    await page.open();
    await page.selectTab('My Recipes');

    await page.search.fill('banana');
    await expect(page.grid.cardByTitle('Banana Bread')).toBeVisible();
    await expect(page.grid.cardByTitle('My Chilli')).toHaveCount(0);

    // Both seeded recipes carry flour, so an ingredient match returns them both.
    await page.search.fill('flour');
    await expect(page.grid.cards).toHaveCount(2);
  });
});

test.describe('Folders', () => {
  test('create, rename and delete a folder', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    const page = new SavedRecipesPage(app);
    await page.open();

    await page.createFolder('Weeknights');
    await expect
      .poll(async () => (await adminDb.collection('folders').where('userId', '==', user.uid).get()).size)
      .toBe(1);

    await page.renameFolder('Weeknights', 'Fast Dinners');
    await expect
      .poll(async () => {
        const snap = await adminDb.collection('folders').where('userId', '==', user.uid).get();
        return snap.docs[0]?.data()?.name;
      })
      .toBe('Fast Dinners');

    await page.deleteFolder('Fast Dinners');
    await expect
      .poll(async () => (await adminDb.collection('folders').where('userId', '==', user.uid).get()).size)
      .toBe(0);
  });

  test('deleting a folder keeps the recipes it held', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Survivor Stew');
    const folderId = await seedFolder(user.uid, 'Temporary');
    await adminDb.doc(`folders/${folderId}`).update({
      recipes: [{ recipeId, isMyRecipe: true }],
    });

    const page = new SavedRecipesPage(app);
    await page.open();
    await page.deleteFolder('Temporary');

    await page.selectTab('My Recipes');
    await expect(page.grid.cardByTitle('Survivor Stew')).toBeVisible();
    expect((await adminDb.doc(`recipes/${user.uid}_${recipeId}`).get()).exists).toBe(true);
  });

  test('a recipe can be added to a folder from its card', async ({ app, user }) => {
    await seedSavedSpoonacular(user.uid, SPOON_IDS.pasta, { favorite: true, favoriteOrder: 0 });
    const folderId = await seedFolder(user.uid, 'Pasta Night');

    const page = new SavedRecipesPage(app);
    await page.open();
    await page.grid.addToFolder(SPOON_IDS.pasta, 'Pasta Night');

    await expect
      .poll(async () => (await adminDb.doc(`folders/${folderId}`).get()).data()?.recipes?.length)
      .toBe(1);
  });

  test('unfavouriting from Favorites removes the card immediately', async ({ app, user }) => {
    await seedSavedSpoonacular(user.uid, SPOON_IDS.pasta, { favorite: true, favoriteOrder: 0 });

    const page = new SavedRecipesPage(app);
    await page.open();
    await page.selectTab('Favorites');
    await expect(page.grid.cardByTitle('Lemon Garlic Pasta')).toBeVisible();

    // The grid derives from the same query cache the toggle patches optimistically.
    await page.grid.toggleFavorite(SPOON_IDS.pasta);
    await expect(page.grid.cardByTitle('Lemon Garlic Pasta')).toHaveCount(0);
  });

  test('Add Recipe from Saved Recipes opens the form', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'My Chilli');
    const page = new SavedRecipesPage(app);
    await page.open();
    await page.selectTab('My Recipes');

    await app.getByRole('link', { name: 'Add Recipe' }).click();
    await app.waitForURL('**/addRecipe**');
    await new RecipeFormPage(app).expectVisible();
  });
});
