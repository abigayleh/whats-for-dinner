import { expect, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { AddGroceryListPage, GroceryListsPage } from '../../support/pages/groceryLists';

type Item = { name: string; checked?: boolean; category?: string };

async function seedList(userId: string, name: string, items: Item[] = [], order?: number) {
  const doc: Record<string, unknown> = {
    userId,
    name,
    items: items.map((i) => ({ checked: false, ...i })),
    createdAt: new Date().toISOString(),
  };
  if (order !== undefined) doc.order = order;
  const ref = await adminDb.collection('groceryLists').add(doc);
  return ref.id;
}

const listsFor = async (userId: string) =>
  (await adminDb.collection('groceryLists').where('userId', '==', userId).get()).docs.map((d) => ({
    id: d.id,
    ...(d.data() as { name: string; items: Item[]; order?: number }),
  }));

const itemsOf = async (listId: string) =>
  ((await adminDb.doc(`groceryLists/${listId}`).get()).data()?.items ?? []) as Item[];

test.describe('Grocery list index', () => {
  test('shows an empty state before any list exists', async ({ app }) => {
    const page = new GroceryListsPage(app);
    await page.open();
    await expect(app.getByText('No grocery lists yet.')).toBeVisible();
  });

  test('creates a list with items from /addGroceryList', async ({ app, user }) => {
    const add = new AddGroceryListPage(app);
    await add.open();
    await add.create('Weekly Shop', ['Milk (1 gallon)', 'Bread']);

    await expect.poll(async () => (await listsFor(user.uid)).length).toBe(1);
    const [list] = await listsFor(user.uid);
    expect(list.name).toBe('Weekly Shop');
    expect(list.items.map((i) => i.name)).toEqual(['Milk (1 gallon)', 'Bread']);
  });

  test('an item can be removed while building the new list', async ({ app, user }) => {
    const add = new AddGroceryListPage(app);
    await add.open();

    await app.getByPlaceholder('Grocery List Title').fill('Trimmed');
    for (const item of ['Keep', 'Drop']) {
      await app.getByPlaceholder('Add an item').fill(item);
      await app.getByRole('button', { name: 'Add', exact: true }).click();
    }
    await app.getByLabel('Delete Drop').click();
    await app.getByRole('button', { name: /^Save/ }).click();

    await expect.poll(async () => (await listsFor(user.uid))[0]?.items.map((i) => i.name)).toEqual(['Keep']);
  });

  test('an empty list is valid', async ({ app, user }) => {
    const add = new AddGroceryListPage(app);
    await add.open();
    await add.create('Nothing Yet');

    await expect.poll(async () => (await listsFor(user.uid))[0]?.name).toBe('Nothing Yet');
    expect((await listsFor(user.uid))[0].items).toEqual([]);
  });

  test('cards expand and collapse in place', async ({ app, user }) => {
    await seedList(user.uid, 'Weekly Shop', [{ name: 'Milk' }]);
    const page = new GroceryListsPage(app);
    await page.open();

    await expect(page.items).toHaveCount(0);
    await page.expand('Weekly Shop');
    await expect(page.items).toHaveCount(1);

    await page.collapse('Weekly Shop');
    await expect(page.items).toHaveCount(0);
  });

  test('the item count reflects the list contents', async ({ app, user }) => {
    await seedList(user.uid, 'Two Things', [{ name: 'Milk' }, { name: 'Bread' }]);
    await seedList(user.uid, 'One Thing', [{ name: 'Eggs' }]);

    const page = new GroceryListsPage(app);
    await page.open();
    await expect(page.card('Two Things')).toContainText('2 items');
    await expect(page.card('One Thing')).toContainText('1 item');
  });

  test('deleting a list removes it', async ({ app, user }) => {
    await seedList(user.uid, 'Doomed', [{ name: 'Milk' }]);
    const page = new GroceryListsPage(app);
    await page.open();

    await page.deleteList('Doomed');
    await expect.poll(async () => (await listsFor(user.uid)).length).toBe(0);
  });
});

test.describe('Grocery list items', () => {
  test('adds items and persists them', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop');
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.addItems(['Flour (2 cups)', 'Butter']);

    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Flour (2 cups)', 'Butter']);
  });

  // BUG: GroceryListItems PATCHes the whole item array on every blur, with no
  // request sequencing or cancellation. Typing two rows quickly issues two
  // overlapping PATCHes; if the earlier one (holding only the first item) lands
  // last, the second item is silently dropped — the row vanishes on next load.
  // Fix by serialising the saves or ignoring a response older than the newest
  // in-flight request, then drop the fixme. NOTE: intermittent — it reproduced
  // roughly 1 run in 5 locally, so one green run does not mean it is fixed.
  test.fixme('keeps both items when two rows are typed without pausing', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop');
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.addItemsFast(['Flour (2 cups)', 'Butter']);

    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Flour (2 cups)', 'Butter']);
  });

  test('editing an item name persists on blur', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Mlik' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.itemField(0).fill('Milk');
    await page.itemField(0).blur();

    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Milk']);
  });

  test('checking an item off removes it', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Milk' }, { name: 'Bread' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    // Ticking the box deletes the row outright — checked off means done.
    await page.checkOff('Milk');

    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Bread']);
  });

  test('the delete button removes an item', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Milk' }, { name: 'Bread' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.deleteItem('Bread');
    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Milk']);
  });

  test('a blank row is never persisted', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Milk' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.itemField(0).press('Enter');
    await page.addItems(['Bread'], 1);

    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Milk', 'Bread']);
  });

  test('items survive a reload', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop');
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.addItems(['Rice']);

    // Wait for the PATCH to land, otherwise the reload races the save.
    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Rice']);

    await page.open();
    await page.expand('Weekly Shop');
    await expect.poll(async () => page.itemNames()).toEqual(['Rice']);
  });
});

test.describe('Auto sort', () => {
  test('labels items and reorders them into store-walk order', async ({ app, user, stubs }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [
      { name: 'Milk' },
      { name: 'Apples' },
    ]);
    // Milk/apples resolve from the local dictionary, so the model is never asked.
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');

    await page.autoSort('Weekly Shop');

    // Produce ranks before Dairy & Eggs in GROCERY_CATEGORIES.
    await expect.poll(async () => (await itemsOf(listId)).map((i) => i.name)).toEqual(['Apples', 'Milk']);
    const stored = await itemsOf(listId);
    expect(stored.find((i) => i.name === 'Apples')?.category).toBe('Produce');
    expect(stored.find((i) => i.name === 'Milk')?.category).toBe('Dairy & Eggs');
    expect(stubs.categoryRequests.length).toBeLessThanOrEqual(1);
  });

  test('falls back to the dictionary when the categories API returns nothing', async ({
    app,
    user,
    stubs,
  }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [
      { name: 'Apples' },
      { name: 'Zorblax paste' },
    ]);
    stubs.categoryResponse = {}; // mirrors a missing OPENROUTER_API_KEY

    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.autoSort('Weekly Shop');

    // The known item still gets labelled; the unknown one is simply left alone.
    await expect
      .poll(async () => (await itemsOf(listId)).find((i) => i.name === 'Apples')?.category)
      .toBe('Produce');
    const stored = await itemsOf(listId);
    expect(stored.find((i) => i.name === 'Zorblax paste')?.category).toBeUndefined();
  });

  test('uses the model answer for items the dictionary does not know', async ({
    app,
    user,
    stubs,
  }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Zorblax paste' }]);
    stubs.categoryResponse = { 'zorblax paste': 'Condiments & Sauces' };

    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.autoSort('Weekly Shop');

    await expect
      .poll(async () => (await itemsOf(listId))[0]?.category)
      .toBe('Condiments & Sauces');
    expect(stubs.categoryRequests.length).toBe(1);
  });

  test('Auto sort is unavailable for an empty list', async ({ app, user }) => {
    await seedList(user.uid, 'Empty');
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Empty');

    await expect(app.getByLabel('Auto sort Empty')).toBeDisabled();
  });
});

test.describe('Quick add', () => {
  test('saves regulars and merges the selected ones into the open list', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Bread' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.openQuickAdd('Weekly Shop');

    await app.getByRole('button', { name: '+ Add item' }).click();
    const field = app.getByLabel('Quick add item').last();
    await field.fill('Milk (2 gallons)');
    await field.blur();

    await app.getByLabel('Include Milk (2 gallons)').check();
    await app.getByRole('button', { name: 'Add to grocery list' }).click();

    await expect
      .poll(async () => (await itemsOf(listId)).map((i) => i.name))
      .toEqual(['Bread', 'Milk (2 gallons)']);
  });

  test('quick add items persist across sessions for the family', async ({ app, user }) => {
    await seedList(user.uid, 'Weekly Shop', [{ name: 'Bread' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.openQuickAdd('Weekly Shop');

    await app.getByRole('button', { name: '+ Add item' }).click();
    const field = app.getByLabel('Quick add item').last();
    await field.fill('Eggs (1 dozen)');
    await field.blur();
    await app.getByRole('button', { name: 'Close' }).click();

    await page.open();
    await page.expand('Weekly Shop');
    await page.openQuickAdd('Weekly Shop');
    await expect(app.getByLabel('Include Eggs (1 dozen)')).toBeVisible();
  });

  test('a quick add row can be deleted', async ({ app, user }) => {
    await seedList(user.uid, 'Weekly Shop', [{ name: 'Bread' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.openQuickAdd('Weekly Shop');

    await app.getByRole('button', { name: '+ Add item' }).click();
    const field = app.getByLabel('Quick add item').last();
    await field.fill('Temporary');
    await field.blur();

    await app.getByLabel('Delete Temporary').click();
    await expect(app.getByLabel('Include Temporary')).toHaveCount(0);
  });

  test('nothing is added when no row is selected', async ({ app, user }) => {
    const listId = await seedList(user.uid, 'Weekly Shop', [{ name: 'Bread' }]);
    const page = new GroceryListsPage(app);
    await page.open();
    await page.expand('Weekly Shop');
    await page.openQuickAdd('Weekly Shop');

    await expect(app.getByRole('button', { name: 'Add to grocery list' })).toBeDisabled();
    await app.getByRole('button', { name: 'Close' }).click();

    expect((await itemsOf(listId)).map((i) => i.name)).toEqual(['Bread']);
  });
});
