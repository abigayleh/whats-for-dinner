import { expect, gotoHydrated, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { GroceryListsPage } from '../../support/pages/groceryLists';
import { dateKey } from '../../support/pages/mealPlanner';
import { SPOON_IDS } from '../../fixtures/spoonacular';

async function seedMyRecipe(userId: string, name: string, servings = 2) {
  const recipeId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await adminDb.doc(`recipes/${userId}_${recipeId}`).set({
    userId,
    recipeId,
    name,
    servings,
    cookTime: null,
    imageUrl: '',
    ingredients: [
      { quantity: 2, measurement: 'cups', name: 'flour' },
      { quantity: 1, measurement: 'tablespoon', name: 'sugar' },
    ],
    ingredientSections: [],
    steps: [],
    order: 0,
  });
  return recipeId;
}

const seedList = async (userId: string, name: string, items: { name: string }[] = []) =>
  (
    await adminDb.collection('groceryLists').add({
      userId,
      name,
      items: items.map((i) => ({ ...i, checked: false })),
      createdAt: new Date().toISOString(),
    })
  ).id;

const itemsOf = async (id: string) =>
  ((await adminDb.doc(`groceryLists/${id}`).get()).data()?.items ?? []) as { name: string }[];

/** The shared Dropdown renders a button trigger and role=option rows. */
async function chooseFromDropdown(page: Parameters<typeof gotoHydrated>[0], label: string, option: string) {
  await page.getByRole('button', { name: label }).click();
  await page.getByRole('option', { name: option }).click();
}

test.describe('Add to Grocery List from a recipe', () => {
  test('adds the recipe ingredients to an existing list', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Bread' }]);

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await expect(app.getByRole('heading', { name: 'Add to Grocery List' })).toBeVisible();

    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');
    await app.getByRole('button', { name: 'Add to List' }).click();

    // groceryItemMerge writes recipe lines as "Name (qty unit)".
    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Bread', 'Flour (2 cups)', 'Sugar (1 tablespoon)']);
  });

  test('creates a new list when asked', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', '+ New list...');
    await app.getByPlaceholder('New list name').fill('Baking Run');
    await app.getByRole('button', { name: 'Add to List' }).click();

    await expect
      .poll(async () => {
        const snap = await adminDb.collection('groceryLists').where('userId', '==', user.uid).get();
        return snap.docs.map((d) => d.data().name);
      })
      .toEqual(['Baking Run']);
  });

  test('deselected ingredients are left out', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');
    const listId = await seedList(user.uid, 'Weekly Shop');

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');

    await app.getByLabel(/^Include Sugar/).uncheck();
    await app.getByRole('button', { name: 'Add to List' }).click();

    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Flour (2 cups)']);
  });

  test('an edited line is added as typed', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');
    const listId = await seedList(user.uid, 'Weekly Shop');

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');

    await app.getByLabel('Ingredient').first().fill('Wholemeal flour (3 cups)');
    await app.getByLabel(/^Include Sugar/).uncheck();
    await app.getByRole('button', { name: 'Add to List' }).click();

    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Wholemeal flour (3 cups)']);
  });

  test('raising servings rescales the quantities', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes', 2);
    const listId = await seedList(user.uid, 'Weekly Shop');

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');

    await app.getByLabel('Increase servings').last().click();
    await app.getByLabel('Increase servings').last().click();
    await app.getByRole('button', { name: 'Add to List' }).click();

    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Flour (4 cups)', 'Sugar (2 tablespoons)']);
  });

  test('a blank line is skipped', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');
    const listId = await seedList(user.uid, 'Weekly Shop');

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');

    await app.getByLabel('Ingredient').first().fill('   ');
    await app.getByRole('button', { name: 'Add to List' }).click();

    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Sugar (1 tablespoon)']);
  });

  test('merges with a matching line already on the list', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Flour (1 cup)' }]);

    await gotoHydrated(app, `/myRecipe/${recipeId}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');
    await app.getByLabel(/^Include Sugar/).uncheck();
    await app.getByRole('button', { name: 'Add to List' }).click();

    // One combined row rather than two flour lines. Poll the name, not the count:
    // the count is already 1 before the write lands.
    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Flour (3 cups)']);
  });

  test('is available from a saved Spoonacular recipe too', async ({ app, user }) => {
    await adminDb.doc(`userRecipes/${user.uid}_${SPOON_IDS.pasta}`).set({
      userId: user.uid,
      recipeId: SPOON_IDS.pasta,
      favorite: true,
      favoriteOrder: 0,
    });
    const listId = await seedList(user.uid, 'Weekly Shop');

    await gotoHydrated(app, `/recipe/${SPOON_IDS.pasta}`);
    await app.getByRole('button', { name: 'Add to Grocery List' }).click();
    await chooseFromDropdown(app, 'Grocery list', 'Weekly Shop');
    await app.getByRole('button', { name: 'Add to List' }).click();

    await expect.poll(async () => (await itemsOf(listId)).length).toBeGreaterThan(0);
  });
});

test.describe('Generate a list from the meal plan', () => {
  test('pulls the ingredients of everything planned in the range', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Pancakes');
    const date = dateKey(1);
    await adminDb.collection('mealPlans').add({
      userId: user.uid,
      recipeId,
      isMyRecipe: true,
      servings: 2,
      date,
      type: 'dinner',
      createdAt: new Date().toISOString(),
    });

    await gotoHydrated(app, '/addGroceryList');
    await app.getByRole('button', { name: 'Generate From Meal Plan' }).click();
    await expect(app.getByText('Pick a date range')).toBeVisible();

    await app.getByLabel('Start Date').fill(date);
    await app.getByLabel('End Date').fill(date);
    await app.getByRole('button', { name: 'Add Ingredients' }).click();

    // Generated rows are editable inputs (text lives in the value, not the DOM text),
    // and the generator renders "2 cups flour" — not groceryItemMerge's "Flour (2 cups)".
    await expect(app.getByLabel(/^Edit .*flour/i)).toBeVisible();

    await app.getByPlaceholder('Grocery List Title').fill('From The Plan');
    await app.getByRole('button', { name: /^Save/ }).click();

    await expect
      .poll(async () => {
        const snap = await adminDb.collection('groceryLists').where('userId', '==', user.uid).get();
        return snap.docs[0]?.data()?.items?.length ?? 0;
      })
      .toBeGreaterThan(0);
  });

  test('cannot generate when nothing is planned in the range', async ({ app }) => {
    await gotoHydrated(app, '/addGroceryList');
    await app.getByRole('button', { name: 'Generate From Meal Plan' }).click();

    await expect(app.getByRole('button', { name: 'Add Ingredients' })).toBeDisabled();
    await app.getByRole('button', { name: 'Cancel' }).click();
    await expect(app.getByText('Pick a date range')).toBeHidden();
  });
});

test.describe('Family sharing', () => {
  test('a second family member sees the same grocery lists', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Shared Shop', [{ name: 'Milk' }]);

    // A second account in the same family.
    const { createTestUser, writeUserProfile } = await import('../../support/emulator');
    const partner = await createTestUser();
    await writeUserProfile({
      uid: partner.uid,
      email: partner.email,
      name: partner.name,
      familyId: user.familyId,
    });

    const page = new GroceryListsPage(app);
    await page.open();
    await expect(page.card('Shared Shop')).toBeVisible();
    expect((await itemsOf(listId)).map((i) => i.name)).toEqual(['Milk']);
  });
});
