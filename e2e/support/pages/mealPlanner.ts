import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../test';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

/** ISO date key (YYYY-MM-DD) the grid uses, offset from today. */
export function dateKey(offsetDays: number) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export class MealPlannerPage {
  constructor(private readonly page: Page) {}

  async open() {
    await gotoHydrated(this.page, '/mealPlanner');
    await expect(this.page.getByRole('heading', { name: 'Weekly Meal Planner' })).toBeVisible();
  }

  cell(date: string, meal: MealType): Locator {
    return this.page.locator(`[data-testid="meal-cell"][data-date="${date}"][data-meal="${meal}"]`);
  }

  /** Picks a recipe into a slot: open the picker, choose a card, confirm servings. */
  async planMeal(date: string, meal: MealType, recipeTitle: string) {
    await this.cell(date, meal).click();
    const picker = this.page.getByRole('dialog').filter({ hasText: 'Select recipe for' });
    await expect(picker).toBeVisible();

    await picker.getByTestId('recipe-card').filter({ hasText: recipeTitle }).first().click();
    await this.page.getByRole('button', { name: 'Add to Calendar' }).click();
    await expect(picker).toBeHidden();
  }

  async removeMeal(date: string, meal: MealType) {
    await this.cell(date, meal).getByLabel('Delete planned meal').click();
  }

  async expectPlanned(date: string, meal: MealType, recipeTitle: string) {
    await expect(this.cell(date, meal).getByAltText(recipeTitle)).toBeVisible();
  }

  async expectEmpty(date: string, meal: MealType) {
    await expect(this.cell(date, meal)).toContainText('No meal planned');
  }

  get weekRange() {
    return this.page.locator('[class*="weekRange"]');
  }
}
