// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Strip Next-only boolean props so they don't reach the DOM <img> as attributes.
vi.mock('next/image', () => ({
  default: ({ unoptimized, fill, priority, ...p }: any) => <img {...p} />,
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...p }: any) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));

// showRating pulls in RecipeRating → RecipeSaveActions, which reads AuthContext
// and writes userRecipes. Stub both so the smoke render doesn't touch network.
vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
vi.mock('@/app/auth/userRecipesWrite', () => ({
  writeUserRecipe: vi.fn(async () => {}),
  userRecipeDocId: (userId: string, recipeId: string) => `${userId}_${recipeId}`,
}));

import RecipeCard from '@/components/RecipeCard/RecipeCard';
import { userRecipesQueryKey } from '@/app/auth/userRecipesCache';
import { resetAuth } from '@/tests/setup/authContextMock';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

const recipe = { id: 'r1', title: 'Chicken Soup', image: 'http://img/soup.jpg' };

afterEach(() => resetAuth());

describe('RecipeCard', () => {
  it('renders the title', () => {
    renderWithProviders(<RecipeCard recipe={recipe} />);
    expect(screen.getByRole('heading', { name: 'Chicken Soup' })).toBeInTheDocument();
  });

  it('renders the image with a src and alt falling back to the title', () => {
    renderWithProviders(<RecipeCard recipe={{ id: 'r1', title: 'Chicken Soup', image: 'http://img/soup.jpg' }} />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'http://img/soup.jpg');
    expect(img).toHaveAttribute('alt', 'Chicken Soup');
  });

  it('uses an explicit imageAlt when provided', () => {
    renderWithProviders(
      <RecipeCard recipe={{ id: 'r1', title: 'Chicken Soup', image: 'http://img/soup.jpg', imageAlt: 'A warm bowl' }} />
    );
    expect(screen.getByRole('img')).toHaveAttribute('alt', 'A warm bowl');
  });

  it('renders a placeholder when there is no image', () => {
    renderWithProviders(<RecipeCard recipe={{ id: 'r1', title: 'No Photo' }} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('No image')).toBeInTheDocument();
  });

  it('renders as a link when href is given', () => {
    renderWithProviders(<RecipeCard recipe={recipe} href="/recipe/r1" />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/recipe/r1');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders as a button with accessible name "Select <title>" when onClick is given', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<RecipeCard recipe={recipe} onClick={onClick} />);

    const button = screen.getByRole('button', { name: 'Select Chicken Soup' });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledWith(recipe);
  });

  it('prefers href over onClick when both are given (renders a link, no button)', () => {
    renderWithProviders(<RecipeCard recipe={recipe} href="/recipe/r1" onClick={vi.fn()} />);
    expect(screen.getByRole('link')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders a static card (no link, no button) when neither href nor onClick is given', () => {
    renderWithProviders(<RecipeCard recipe={recipe} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not render the rating footer when showRating is false', () => {
    renderWithProviders(<RecipeCard recipe={recipe} cookTime={20} />);
    // cookTime only shows via RecipeRating, which showRating gates.
    expect(screen.queryByText('20 min')).not.toBeInTheDocument();
  });

  it('renders the rating footer (smoke) when showRating is true', () => {
    renderWithProviders(<RecipeCard recipe={recipe} showRating cookTime={20} />, {
      seed: [[userRecipesQueryKey('u1', ['u1']), []]],
    });
    // RecipeRating renders the cook time and the save-action buttons.
    expect(screen.getByText('20 min')).toBeInTheDocument();
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});
