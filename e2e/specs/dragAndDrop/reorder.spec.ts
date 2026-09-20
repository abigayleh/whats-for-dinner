import { expect, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { keyboardDrag, mouseDrag } from '../../support/drag';
import { GroceryListsPage } from '../../support/pages/groceryLists';
import { SavedRecipesPage } from '../../support/pages/savedRecipes';
import { SPOON_IDS } from '../../fixtures/spoonacular';

async function seedList(userId: string, name: string, order: number, items: { name: string }[] = []) {
  const ref = await adminDb.collection('groceryLists').add({
    userId,
    name,
    order,
    items: items.map((i) => ({ ...i, checked: false })),
    createdAt: new Date().toISOString(),
  });
  return ref.id;
}

async function seedMyRecipe(userId: string, name: string, order: number) {
  const recipeId = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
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

const orderedListNames = async (userId: string) => {
  const snap = await adminDb.collection('groceryLists').where('userId', '==', userId).get();
  return snap.docs
    .map((d) => d.data() as { name: string; order?: number })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((l) => l.name);
};

test.describe('Grocery list reordering', () => {
  test('a list card can be moved with the keyboard and the order persists', async ({
    app,
    user,
  }) => {
    await seedList(user.uid, 'First', 0);
    await seedList(user.uid, 'Second', 1);
    await seedList(user.uid, 'Third', 2);

    const page = new GroceryListsPage(app);
    await page.open();
    expect(await page.listOrder()).toEqual(['First', 'Second', 'Third']);

    // Handle mode registers a KeyboardSensor, so this needs no coordinates.
    await keyboardDrag(app.getByLabel('Reorder First'), 'down', 1);

    await expect.poll(async () => page.listOrder()).toEqual(['Second', 'First', 'Third']);
    await expect.poll(async () => orderedListNames(user.uid)).toEqual(['Second', 'First', 'Third']);

    await page.open();
    expect(await page.listOrder()).toEqual(['Second', 'First', 'Third']);
  });

  test('a list can be moved back up again', async ({ app, user }) => {
    await seedList(user.uid, 'First', 0);
    await seedList(user.uid, 'Second', 1);

    const page = new GroceryListsPage(app);
    await page.open();

    await keyboardDrag(app.getByLabel('Reorder Second'), 'up', 1);
    await expect.poll(async () => page.listOrder()).toEqual(['Second', 'First']);
  });

  test('items inside a list reorder by mouse and persist', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', 0, [
      { name: 'Apples' },
      { name: 'Bread' },
      { name: 'Cheese' },
    ]);

    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    expect(await page.itemNames()).toEqual(['Apples', 'Bread', 'Cheese']);

    // Row mode has no KeyboardSensor — the whole row is the grip.
    await mouseDrag(app, page.items.nth(0), page.items.nth(2));

    await expect
      .poll(async () => page.itemNames())
      .toEqual(['Bread', 'Cheese', 'Apples']);

    await expect
      .poll(async () => {
        const items = ((await adminDb.doc(`groceryLists/${listId}`).get()).data()?.items ??
          []) as { name: string }[];
        return items.map((i) => i.name);
      })
      .toEqual(['Bread', 'Cheese', 'Apples']);
  });
});

test.describe('Saved Recipes reordering', () => {
  test('my recipes reorder by mouse and the order survives a reload', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'Alpha', 0);
    await seedMyRecipe(user.uid, 'Beta', 1);
    await seedMyRecipe(user.uid, 'Gamma', 2);

    const page = new SavedRecipesPage(app);
    await page.open();
    await page.selectTab('My Recipes');
    await page.useMyOrder();
    await expect(page.grid.cards).toHaveCount(3);
    expect(await page.grid.titles()).toEqual(['Alpha', 'Beta', 'Gamma']);

    await mouseDrag(app, page.grid.cards.nth(0), page.grid.cards.nth(2));

    await expect(page.grid.cards).toHaveCount(3);
    await expect.poll(async () => page.grid.titles()).toEqual(['Beta', 'Gamma', 'Alpha']);

    await page.open();
    await page.selectTab('My Recipes');
    await page.useMyOrder();
    await expect.poll(async () => page.grid.titles()).toEqual(['Beta', 'Gamma', 'Alpha']);
  });

  test('favourites reorder independently of my recipes', async ({ app, user }) => {
    for (const [index, id] of [SPOON_IDS.pasta, SPOON_IDS.curry, SPOON_IDS.salad].entries()) {
      await adminDb.doc(`userRecipes/${user.uid}_${id}`).set({
        userId: user.uid,
        recipeId: id,
        favorite: true,
        favoriteOrder: index,
      });
    }

    const page = new SavedRecipesPage(app);
    await page.open();
    await page.selectTab('Favorites');
    await page.useMyOrder();
    await expect(page.grid.cards).toHaveCount(3);
    const before = await page.grid.order();

    await mouseDrag(app, page.grid.cards.nth(0), page.grid.cards.nth(2));

    // DragOverlay renders a clone of the lifted card, so wait for it to unmount
    // before sampling — otherwise the order comes back with a duplicate id.
    await expect(page.grid.cards).toHaveCount(3);
    await expect.poll(async () => page.grid.order()).not.toEqual(before);
    const after = await page.grid.order();
    expect(after[after.length - 1]).toBe(before[0]);

    await page.open();
    await page.selectTab('Favorites');
    await page.useMyOrder();
    await expect.poll(async () => page.grid.order()).toEqual(after);
  });
});

test.describe('Folder tab reordering', () => {
  test('folder tabs can be dragged into a new order', async ({ app, user }) => {
    for (const [index, name] of ['Alpha', 'Beta', 'Gamma'].entries()) {
      await adminDb.collection('folders').add({ name, userId: user.uid, order: index, recipes: [] });
    }

    const page = new SavedRecipesPage(app);
    await page.open();
    await expect(app.getByTestId('folder-tab')).toHaveCount(3);
    expect(await page.folderOrder()).toEqual(['Alpha', 'Beta', 'Gamma']);

    await mouseDrag(app, page.folderTab('Alpha'), page.folderTab('Gamma'));

    await expect.poll(async () => page.folderOrder()).toEqual(['Beta', 'Gamma', 'Alpha']);

    // The visible list re-sorts by `order` every render, so a reload proves the
    // stamp was persisted rather than only the array being rearranged.
    await page.open();
    await expect.poll(async () => page.folderOrder()).toEqual(['Beta', 'Gamma', 'Alpha']);
  });
});
