import { expect, test } from '../../support/test';
import { adminDb } from '../../support/emulator';
import { dateKey, MealPlannerPage } from '../../support/pages/mealPlanner';
import { SPOON_IDS } from '../../fixtures/spoonacular';

async function seedMyRecipe(userId: string, name: string) {
  const recipeId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await adminDb.doc(`recipes/${userId}_${recipeId}`).set({
    userId,
    recipeId,
    name,
    servings: 2,
    cookTime: null,
    imageUrl: `https://img.spoonacular.test/${name.replace(/\s+/g, '-')}.jpg`,
    ingredients: [{ quantity: 1, measurement: 'cup', name: 'rice' }],
    ingredientSections: [],
    steps: [],
    order: 0,
  });
  return recipeId;
}

const plansFor = async (userId: string) =>
  (await adminDb.collection('mealPlans').where('userId', '==', userId).get()).docs.map((d) => d.data());

test.describe('Meal planner calendar', () => {
  test('renders a week of slots for every meal type', async ({ app }) => {
    const planner = new MealPlannerPage(app);
    await planner.open();

    // 7 days x 4 meal types.
    await expect(app.getByTestId('meal-cell')).toHaveCount(28);
    await expect(planner.weekRange).not.toBeEmpty();
    await planner.expectEmpty(dateKey(1), 'dinner');
  });

  test('week navigation moves the range forward and back', async ({ app }) => {
    const planner = new MealPlannerPage(app);
    await planner.open();

    const initial = await planner.weekRange.innerText();
    await app.getByRole('button', { name: 'Next Week' }).click();
    await expect(planner.weekRange).not.toHaveText(initial);

    await app.getByRole('button', { name: 'Previous Week' }).click();
    await expect(planner.weekRange).toHaveText(initial);
  });

  test('the calendar cannot page back before the current week', async ({ app }) => {
    const planner = new MealPlannerPage(app);
    await planner.open();
    await expect(app.getByRole('button', { name: 'Previous Week' })).toBeDisabled();
  });
});

test.describe('Planning meals', () => {
  test('plans a custom recipe into a slot and persists it', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'Rice Bowl');
    const planner = new MealPlannerPage(app);
    await planner.open();

    const date = dateKey(1);
    await planner.planMeal(date, 'dinner', 'Rice Bowl');
    await planner.expectPlanned(date, 'dinner', 'Rice Bowl');

    await expect.poll(async () => (await plansFor(user.uid)).length).toBe(1);
    const [plan] = await plansFor(user.uid);
    expect(plan.date).toBe(date);
    // The route stores `type`, and normalises the UI's "Snacks" slot to "snack".
    expect(plan.type).toBe('dinner');
    expect(plan.servings).toBeGreaterThan(0);
  });

  test('a planned meal survives a reload', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'Rice Bowl');
    const planner = new MealPlannerPage(app);
    await planner.open();

    const date = dateKey(2);
    await planner.planMeal(date, 'lunch', 'Rice Bowl');
    await planner.expectPlanned(date, 'lunch', 'Rice Bowl');

    await planner.open();
    await planner.expectPlanned(date, 'lunch', 'Rice Bowl');
  });

  test('a saved Spoonacular recipe can be planned from the picker', async ({ app, user }) => {
    await adminDb.doc(`userRecipes/${user.uid}_${SPOON_IDS.pasta}`).set({
      userId: user.uid,
      recipeId: SPOON_IDS.pasta,
      favorite: true,
      favoriteOrder: 0,
    });

    const planner = new MealPlannerPage(app);
    await planner.open();

    const date = dateKey(1);
    await planner.planMeal(date, 'breakfast', 'Lemon Garlic Pasta');
    await planner.expectPlanned(date, 'breakfast', 'Lemon Garlic Pasta');
    await expect.poll(async () => (await plansFor(user.uid)).length).toBe(1);
  });

  test('removing a planned meal clears the slot and the record', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'Rice Bowl');
    const planner = new MealPlannerPage(app);
    await planner.open();

    const date = dateKey(3);
    await planner.planMeal(date, 'snacks', 'Rice Bowl');
    await expect.poll(async () => (await plansFor(user.uid)).length).toBe(1);

    await planner.removeMeal(date, 'snacks');
    await planner.expectEmpty(date, 'snacks');
    await expect.poll(async () => (await plansFor(user.uid)).length).toBe(0);
  });

  test('cancelling the servings step plans nothing', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'Rice Bowl');
    const planner = new MealPlannerPage(app);
    await planner.open();

    const date = dateKey(1);
    await planner.cell(date, 'dinner').click();
    const picker = app.getByRole('dialog').filter({ hasText: 'Select recipe for' });
    await picker.getByTestId('recipe-card').filter({ hasText: 'Rice Bowl' }).first().click();
    await app.getByRole('button', { name: 'Cancel' }).click();

    await app.getByRole('button', { name: 'Close' }).click();
    await planner.expectEmpty(date, 'dinner');
    expect(await plansFor(user.uid)).toHaveLength(0);
  });

  test('clicking a planned slot opens that recipe', async ({ app, user }) => {
    const recipeId = await seedMyRecipe(user.uid, 'Rice Bowl');
    const planner = new MealPlannerPage(app);
    await planner.open();

    const date = dateKey(1);
    await planner.planMeal(date, 'dinner', 'Rice Bowl');
    await planner.cell(date, 'dinner').click();

    await expect(app).toHaveURL(new RegExp(`/myRecipe/${recipeId}`));
  });

  test('the picker can be searched and closed without selecting', async ({ app, user }) => {
    await seedMyRecipe(user.uid, 'Rice Bowl');
    await seedMyRecipe(user.uid, 'Noodle Soup');

    const planner = new MealPlannerPage(app);
    await planner.open();
    await planner.cell(dateKey(1), 'lunch').click();

    const picker = app.getByRole('dialog').filter({ hasText: 'Select recipe for' });
    await picker.getByPlaceholder('Search by recipe or ingredient...').fill('noodle');
    await expect(picker.getByTestId('recipe-card')).toHaveCount(1);

    await app.getByRole('button', { name: 'Close' }).click();
    await expect(picker).toBeHidden();
    await planner.expectEmpty(dateKey(1), 'lunch');
  });

  test('past days cannot be planned', async ({ app }) => {
    const planner = new MealPlannerPage(app);
    await planner.open();

    const past = app.locator('[data-testid="meal-cell"][aria-disabled="true"]');
    if ((await past.count()) === 0) {
      test.skip(true, 'The visible week starts today, so there is no past cell to check');
    }
    // Disabled cells take no pointer events, so force the click past that guard and
    // prove the handler itself refuses rather than only the CSS.
    await past.first().click({ force: true });
    await expect(app.getByRole('dialog').filter({ hasText: 'Select recipe for' })).toBeHidden();
  });
});
