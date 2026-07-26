// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// AddToGroceryListButton renders a (closed) modal that reads auth; stub it.
vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));

import RecipeIngredientsCard from '@/app/recipe/[id]/components/RecipeIngredientsCard';
import type { Ingredient, Recipe } from '@/app/recipe/[id]/types';
import { resetAuth } from '@/tests/setup/authContextMock';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

const ingredient = (over: Partial<Ingredient>): Ingredient => ({
  id: 'i1',
  original: '2 cups flour',
  amount: 2,
  unit: 'cups',
  name: 'flour',
  ...over,
});

const recipe = {
  id: 'r1',
  title: 'Test',
  image: '',
  servings: 2,
  readyInMinutes: 10,
  spoonacularScore: 0,
  instructions: '',
  extendedIngredients: [
    ingredient({ id: 'i1', name: 'flour', original: '2 cups flour' }),
    ingredient({ id: 'i2', name: 'sugar', original: '1 cup sugar' }),
  ],
} as Recipe;

const renderCard = () =>
  renderWithProviders(
    <RecipeIngredientsCard
      recipe={recipe}
      currentServings={2}
      onAdjustServings={() => {}}
      getAdjustedAmount={(ing) => ing.original}
    />
  );

afterEach(() => resetAuth());

describe('RecipeIngredientsCard ingredient tick-off', () => {
  it('renders an unchecked checkbox per ingredient', () => {
    renderCard();
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(2);
    expect(boxes.every((b) => b.getAttribute('aria-checked') === 'false')).toBe(true);
  });

  it('checks an ingredient off when its box is clicked', async () => {
    const user = userEvent.setup();
    renderCard();

    const flourBox = screen.getByRole('checkbox', { name: /Mark flour as done/i });
    await user.click(flourBox);

    expect(flourBox).toHaveAttribute('aria-checked', 'true');
    // The other row is unaffected.
    expect(screen.getByRole('checkbox', { name: /Mark sugar as done/i })).toHaveAttribute('aria-checked', 'false');
  });

  it('toggles back off on a second click', async () => {
    const user = userEvent.setup();
    renderCard();

    const box = screen.getByRole('checkbox', { name: /Mark flour as done/i });
    await user.click(box);
    await user.click(box);
    expect(box).toHaveAttribute('aria-checked', 'false');
  });
});
