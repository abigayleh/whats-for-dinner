import { expect, type Page } from '@playwright/test';
import { gotoHydrated } from '../test';
import { RecipeGrid } from './recipeGrid';

export type CoreTab = 'All Recipes' | 'My Recipes' | 'Favorites' | 'Want to Try';

export class SavedRecipesPage {
  readonly grid: RecipeGrid;

  constructor(private readonly page: Page) {
    this.grid = new RecipeGrid(page);
  }

  async open() {
    await gotoHydrated(this.page, '/savedRecipes');
    await expect(this.tab('All Recipes')).toBeVisible();
  }

  /** Saved Recipes opens shuffled; drag-reorder only works under "My order". */
  async useMyOrder() {
    await this.page.getByRole('button', { name: 'Sort recipes' }).click();
    await this.page.getByRole('option', { name: 'My order' }).click();
  }

  tab(name: CoreTab) {
    return this.page.getByRole('button', { name, exact: true });
  }

  folderTab(name: string) {
    return this.page.getByTestId('folder-tab').filter({ hasText: name });
  }

  /** Rows carry counts now, so the name comes from the attribute rather than the text. */
  async folderOrder(): Promise<string[]> {
    return this.page.getByTestId('folder-tab').evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-folder-name') ?? '')
    );
  }

  /**
   * Rows toggle, and the selection is persisted to sessionStorage per uid — so
   * after a reload the row may already be active and clicking would clear it.
   */
  async selectTab(name: CoreTab) {
    if (!(await this.isTabActive(name))) {
      await this.tab(name).click();
    }
    await expect(this.tab(name)).toHaveAttribute('aria-current', 'true');
  }

  /** Always clicks — use when the toggle itself is what is under test. */
  async toggleTab(name: CoreTab) {
    await this.tab(name).click();
  }

  async isTabActive(name: CoreTab) {
    return (await this.tab(name).getAttribute('aria-current')) === 'true';
  }

  get search() {
    return this.page.getByPlaceholder('Search by recipe or ingredient...');
  }

  async createFolder(name: string) {
    await this.page.getByLabel('Create folder').click();
    await expect(this.page.getByRole('heading', { name: 'Create Folder' })).toBeVisible();
    await this.page.getByPlaceholder('Folder name').fill(name);
    await this.page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(this.folderTab(name)).toBeVisible();
  }

  /** The row toggles, so selecting an already-active folder would deselect it. */
  async selectFolder(name: string) {
    const row = this.folderTab(name);
    const select = row.getByRole('button', { name, exact: true });
    if ((await select.getAttribute('aria-current')) !== 'true') {
      await select.click();
    }
    await expect(select).toHaveAttribute('aria-current', 'true');
  }

  /** Renamed in place in the rail — no modal, commit with Enter. */
  async renameFolder(from: string, to: string) {
    await this.page.getByLabel(`Rename folder ${from}`).click();
    const input = this.page.getByLabel(`Rename ${from}`);
    await input.fill(to);
    await input.press('Enter');
    await expect(this.folderTab(to)).toBeVisible();
  }

  /** Available from any row, so there's no need to select the folder first. */
  async deleteFolder(name: string) {
    await this.page.getByLabel(`Delete folder ${name}`).click();
    await expect(this.page.getByRole('heading', { name: 'Delete Folder?' })).toBeVisible();
    await this.page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(this.folderTab(name)).toHaveCount(0);
  }
}
