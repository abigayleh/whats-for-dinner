import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../test';

/** /myGroceryLists — cards expand inline; there is no per-list detail route. */
export class GroceryListsPage {
  constructor(private readonly page: Page) {}

  async open() {
    await gotoHydrated(this.page, '/myGroceryLists');
    await expect(this.page.getByRole('heading', { name: 'My Grocery Lists' })).toBeVisible();
    await expect(this.page.getByText('Loading grocery lists...')).toBeHidden();
  }

  card(name: string): Locator {
    return this.page.locator('article').filter({ has: this.page.getByRole('heading', { name, level: 2 }) });
  }

  async listOrder(): Promise<string[]> {
    return this.page.locator('article h2').allInnerTexts();
  }

  async expand(name: string) {
    // Wait for the card before probing with count(), which does not auto-wait:
    // on a slower render it returns 0 and the click would be skipped silently.
    await expect(this.card(name)).toBeVisible();

    const collapse = this.page.getByLabel(`Collapse ${name}`);
    if ((await collapse.count()) === 0) {
      await this.page.getByLabel(`Expand ${name}`).click();
    }
    await expect(collapse).toBeVisible();
  }

  async collapse(name: string) {
    await this.page.getByLabel(`Collapse ${name}`).click();
    await expect(this.page.getByLabel(`Expand ${name}`)).toBeVisible();
  }

  async deleteList(name: string) {
    await this.page.getByLabel(`Delete ${name}`).click();
    await expect(this.card(name)).toHaveCount(0);
  }

  /** Item rows of the currently expanded card. */
  get items(): Locator {
    return this.page.getByTestId('grocery-item');
  }

  itemField(index: number): Locator {
    return this.items.nth(index).getByRole('textbox');
  }

  async itemNames(): Promise<string[]> {
    return this.items.locator('textarea').evaluateAll((els) =>
      (els as HTMLTextAreaElement[]).map((el) => el.value)
    );
  }

  /** Every blur PATCHes the whole item array. */
  itemsSaved() {
    return this.page.waitForResponse(
      (r) => r.request().method() === 'PATCH' && /\/api\/myGroceryLists\/[^/]+$/.test(new URL(r.url()).pathname)
    );
  }

  /**
   * Enter appends a fresh blank row below the current one. Each row's save is
   * awaited before typing the next: the app fires one PATCH per blur with no
   * sequencing, so overlapping saves can land out of order (see the fixme in
   * lists.spec.ts). Serialising here keeps unrelated specs off that race.
   */
  async addItems(names: string[], startIndex = 0) {
    for (const [i, name] of names.entries()) {
      const field = this.itemField(startIndex + i);
      await field.fill(name);
      const saved = this.itemsSaved();
      if (i < names.length - 1) await field.press('Enter');
      else await field.blur();
      await saved;
    }
  }

  /** Types straight through without waiting for each save — the racy path. */
  async addItemsFast(names: string[], startIndex = 0) {
    for (const [i, name] of names.entries()) {
      const field = this.itemField(startIndex + i);
      await field.fill(name);
      if (i < names.length - 1) await field.press('Enter');
    }
    await this.itemField(startIndex + names.length - 1).blur();
  }

  /** Ticking the checkbox removes the row — "checked off" means done here. */
  async checkOff(name: string) {
    await this.page.getByLabel(`check off ${name}`).click();
  }

  async deleteItem(name: string) {
    await this.page.getByLabel(`Delete ${name}`).click();
  }

  async autoSort(listName: string) {
    await this.page.getByLabel(`Auto sort ${listName}`).click();
    await expect(this.page.getByLabel(`Auto sort ${listName}`)).not.toHaveText(/Sorting/);
  }

  async openQuickAdd(listName: string) {
    await this.page.getByLabel(`Quick add items to ${listName}`).click();
    await expect(this.page.getByRole('heading', { name: 'Quick add' })).toBeVisible();
  }

  categories(): Locator {
    return this.page.locator('[data-category]');
  }
}

/** /addGroceryList — the only way to create a list. */
export class AddGroceryListPage {
  constructor(private readonly page: Page) {}

  async open() {
    await gotoHydrated(this.page, '/addGroceryList');
    await expect(this.page.getByRole('heading', { name: 'Add Grocery List' })).toBeVisible();
  }

  async create(name: string, items: string[] = []) {
    await this.page.getByPlaceholder('Grocery List Title').fill(name);
    for (const item of items) {
      await this.page.getByPlaceholder('Add an item').fill(item);
      await this.page.getByRole('button', { name: 'Add', exact: true }).click();
    }
    await this.page.getByRole('button', { name: /^Save/ }).click();
  }
}
