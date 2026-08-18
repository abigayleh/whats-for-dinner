import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../test';

/**
 * Browse throttles Spoonacular calls to one per 2s and does not sequence responses,
 * so acting before the initial load settles lets a late response overwrite the
 * result under test. Wait for the network to go quiet first.
 */
export async function openBrowse(page: Page) {
  await gotoHydrated(page, '/browse');
  // Not networkidle — the dev server's HMR connection never lets that settle.
  await expect(page.getByLabel('Loading recipes')).toBeHidden();
}

/**
 * The RecipeCard grid, shared by Browse, Saved Recipes and the Meal Planner picker.
 * Every card carries data-testid="recipe-card" + data-recipe-id from RecipeCard.tsx.
 */
export class RecipeGrid {
  constructor(private readonly page: Page, private readonly root: Locator | Page = page) {}

  get cards(): Locator {
    return this.scope.getByTestId('recipe-card');
  }

  private get scope() {
    return this.root as Locator | Page;
  }

  card(recipeId: string): Locator {
    return this.scope.locator(`[data-testid="recipe-card"][data-recipe-id="${recipeId}"]`);
  }

  cardByTitle(title: string): Locator {
    return this.cards.filter({ hasText: title });
  }

  async titles(): Promise<string[]> {
    return this.cards.locator('h3').allInnerTexts();
  }

  /** Card ids in DOM order — the assertion drag-reorder specs care about. */
  async order(): Promise<string[]> {
    return this.cards.evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-recipe-id') ?? '')
    );
  }

  /**
   * Browse re-renders the whole grid on each throttled fetch, and a click landing
   * during that commit is dropped without error. Retry once rather than let a
   * known re-render race read as a broken link.
   */
  async open(recipeId: string) {
    const link = this.card(recipeId).getByRole('link').first();
    const href = await link.getAttribute('href');

    await link.click();
    try {
      await this.page.waitForURL(`**${href}`, { timeout: 5_000 });
    } catch {
      await link.click();
      await this.page.waitForURL(`**${href}`);
    }
  }

  async toggleFavorite(recipeId: string) {
    await this.card(recipeId).getByTestId('save-favorite').click();
  }

  async toggleWantToTry(recipeId: string) {
    await this.card(recipeId).getByTestId('save-want-to-try').click();
  }

  async addToFolder(recipeId: string, folderName: string) {
    await this.card(recipeId).getByTestId('save-to-folder').click();
    const modal = this.page.getByTestId('folder-modal');
    await expect(modal).toBeVisible();
    await modal.getByTestId('folder-option').filter({ hasText: folderName }).click();
    await modal.getByRole('button', { name: 'Close' }).click();
    await expect(modal).toBeHidden();
  }

  async expectCount(n: number) {
    await expect(this.cards).toHaveCount(n);
  }
}
