// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';
import { resetAuth, setAuth } from '@/tests/setup/authContextMock';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/addRecipe',
  useSearchParams: () => new URLSearchParams(),
}));

import AddRecipePage from '@/app/addRecipe/page';

const setup = () => {
  const addMyRecipe = vi.fn(async () => ({ recipeId: 'new-1' }));
  setAuth({ user: { uid: 'u1' }, addMyRecipe, updateRecipeNotes: vi.fn(async () => {}) });
  return { addMyRecipe, user: userEvent.setup() };
};

const typeRecipe = async (user: ReturnType<typeof userEvent.setup>, ingredient: string) => {
  await user.type(screen.getByLabelText(/recipe title/i), 'Test Loaf');
  await user.type(screen.getAllByPlaceholderText(/e\.g\. 1\/2 cup flour/i)[0], ingredient);
  await user.click(screen.getByRole('button', { name: /save recipe/i }));
};

afterEach(() => {
  resetAuth();
  push.mockClear();
});

describe('Add Recipe save', () => {
  it('saves a recipe whose ingredient lines all parse', async () => {
    const { addMyRecipe, user } = setup();
    renderWithProviders(<AddRecipePage />);

    await typeRecipe(user, '2 cups flour');

    expect(addMyRecipe).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(push).toHaveBeenCalledWith('/savedRecipes'));
  });

  // Regression: a quantity-less line ("salt to taste") fails to parse, so buildPayload
  // returns null. That used to return silently, so Save looked dead.
  it('tells the user why nothing saved when a line has no quantity', async () => {
    const { addMyRecipe, user } = setup();
    renderWithProviders(<AddRecipePage />);

    await typeRecipe(user, 'salt to taste');

    expect(addMyRecipe).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText(/Enter a valid quantity/i)).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText(/each ingredient needs a quantity/i)).toBeTruthy()
    );
  });

  it('re-enables the Save button after a failed validation', async () => {
    const { user } = setup();
    renderWithProviders(<AddRecipePage />);

    await typeRecipe(user, 'olive oil');

    expect(screen.getByRole('button', { name: /save recipe/i })).not.toHaveProperty('disabled', true);
  });
});
