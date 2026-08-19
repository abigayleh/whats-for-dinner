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

  tab(name: CoreTab) {
    return this.page.getByRole('button', { name, exact: true });
  }

  folderTab(name: string) {
    return this.page.getByTestId('folder-tab').filter({ hasText: name });
  }

  async folderOrder(): Promise<string[]> {
    return this.page.getByTestId('folder-tab').evaluateAll((els) =>
      els.map((el) => el.textContent?.trim() ?? '')
    );
  }

  /**
   * Tabs toggle, and the selection is persisted to sessionStorage per uid — so
   * after a reload the tab may already be active and clicking would clear it.
   */
  async selectTab(name: CoreTab) {
    if (!(await this.isTabActive(name))) {
      await this.tab(name).click();
    }
    await expect(this.tab(name)).toHaveClass(/sectionSwitchButtonActive/);
  }

  /** Always clicks — use when the toggle itself is what is under test. */
  async toggleTab(name: CoreTab) {
    await this.tab(name).click();
  }

  async isTabActive(name: CoreTab) {
    const cls = (await this.tab(name).getAttribute('class')) ?? '';
    return /sectionSwitchButtonActive/.test(cls);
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

  /**
   * Folder actions only render while that folder is the active selection, and the
   * tab toggles — clicking an already-active folder deselects it and hides them.
   */
  async selectFolder(name: string) {
    const tab = this.folderTab(name);
    const cls = (await tab.getAttribute('class')) ?? '';
    if (!/sectionSwitchButtonActive/.test(cls)) {
      await tab.getByRole('button').first().click();
    }
    await expect(tab).toHaveClass(/sectionSwitchButtonActive/);
  }

  async renameFolder(from: string, to: string) {
    await this.selectFolder(from);
    await this.page.getByLabel('Edit folder name').click();
    await expect(this.page.getByRole('heading', { name: 'Edit Folder' })).toBeVisible();
    await this.page.getByPlaceholder('Folder name').fill(to);
    await this.page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(this.folderTab(to)).toBeVisible();
  }

  async deleteFolder(name: string) {
    await this.selectFolder(name);
    await this.page.getByLabel('Delete folder').click();
    await expect(this.page.getByRole('heading', { name: 'Delete Folder?' })).toBeVisible();
    await this.page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(this.folderTab(name)).toHaveCount(0);
  }
}
