import { expect, type Page } from '@playwright/test';

const INGREDIENT_PLACEHOLDER = 'e.g. 1/2 cup flour';
const STEP_PLACEHOLDER = 'Write this step...';

/** The shared add/edit recipe form (app/components/recipeForm/RecipeForm.tsx). */
export class RecipeFormPage {
  constructor(private readonly page: Page) {}

  get title() {
    return this.page.getByLabel('Recipe title');
  }

  get cookTime() {
    return this.page.getByLabel('Cook time');
  }

  get servings() {
    return this.page.locator('[class*="servingsValue"]');
  }

  ingredientRow(index: number) {
    return this.page.getByPlaceholder(INGREDIENT_PLACEHOLDER).nth(index);
  }

  stepRow(index: number) {
    return this.page.getByPlaceholder(STEP_PLACEHOLDER).nth(index);
  }

  /** Enter splits the current line, which is how a new row is created. */
  async fillIngredients(lines: string[]) {
    for (const [i, line] of lines.entries()) {
      await this.ingredientRow(i).fill(line);
      if (i < lines.length - 1) await this.ingredientRow(i).press('Enter');
    }
  }

  async fillSteps(steps: string[]) {
    for (const [i, step] of steps.entries()) {
      await this.stepRow(i).fill(step);
      if (i < steps.length - 1) await this.stepRow(i).press('Enter');
    }
  }

  async setServings(target: number) {
    for (let guard = 0; guard < 20; guard += 1) {
      const current = Number(await this.servings.innerText());
      if (current === target) return;
      await this.page.getByLabel(current < target ? 'Increase servings' : 'Decrease servings').click();
    }
    throw new Error(`Could not reach ${target} servings`);
  }

  async save() {
    await this.page.getByRole('button', { name: /Save Recipe|Save Changes/ }).click();
  }

  async fillAndSave(recipe: {
    title: string;
    ingredients: string[];
    steps?: string[];
    cookTime?: string;
    servings?: number;
  }) {
    await this.title.fill(recipe.title);
    if (recipe.cookTime) await this.cookTime.fill(recipe.cookTime);
    if (recipe.servings) await this.setServings(recipe.servings);
    await this.fillIngredients(recipe.ingredients);
    if (recipe.steps?.length) await this.fillSteps(recipe.steps);
    await this.save();
  }

  async expectVisible() {
    await expect(this.title).toBeVisible();
  }
}
