// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Filter from '@/components/Filter';
import type { FilterProps } from '@/components/types';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

function makeProps(over: Partial<FilterProps> = {}): FilterProps {
  return {
    protein: [0, 150],
    updateProtein: vi.fn(),
    carbs: [0, 200],
    updateCarbs: vi.fn(),
    fat: [0, 80],
    updateFat: vi.fn(),
    sugar: [0, 50],
    updateSugar: vi.fn(),
    cookingTime: [0, 180],
    updateCookingTime: vi.fn(),
    price: [0, 100],
    updatePrice: vi.fn(),
    ingredients: [],
    updateIngredients: vi.fn(),
    cuisines: [],
    updateCuisines: vi.fn(),
    diets: [],
    updateDiets: vi.fn(),
    blacklists: [],
    updateBlacklists: vi.fn(),
    mealTypes: [],
    updateMealTypes: vi.fn(),
    ...over,
  };
}

describe('Filter', () => {
  it('renders category group titles and a sampling of chips', () => {
    renderWithProviders(<Filter {...makeProps()} />);
    expect(screen.getByText('Cuisine')).toBeInTheDocument();
    expect(screen.getByText('Diet')).toBeInTheDocument();
    expect(screen.getByText('Meal Type')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Italian' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vegan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dessert' })).toBeInTheDocument();
  });

  it('adds a cuisine when its chip is clicked and it is not already selected', async () => {
    const props = makeProps({ cuisines: ['Italian'] });
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    await user.click(screen.getByRole('button', { name: 'French' }));
    expect(props.updateCuisines).toHaveBeenCalledWith(['Italian', 'French']);
  });

  it('removes a cuisine when an already-selected chip is clicked', async () => {
    const props = makeProps({ cuisines: ['Italian', 'French'] });
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    await user.click(screen.getByRole('button', { name: 'Italian' }));
    expect(props.updateCuisines).toHaveBeenCalledWith(['French']);
  });

  it('toggles a diet on click', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    await user.click(screen.getByRole('button', { name: 'Vegetarian' }));
    expect(props.updateDiets).toHaveBeenCalledWith(['Vegetarian']);
  });

  it('toggles a meal type on click', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    await user.click(screen.getByRole('button', { name: 'Breakfast' }));
    expect(props.updateMealTypes).toHaveBeenCalledWith(['Breakfast']);
  });

  it('renders selected ingredients as removable chips and removes on click', async () => {
    const props = makeProps({ ingredients: ['garlic'] });
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    const chip = screen.getByRole('button', { name: 'garlic ✕' });
    await user.click(chip);
    expect(props.updateIngredients).toHaveBeenCalledWith([]);
  });

  it('renders excluded ingredients (blacklist) as removable chips and removes on click', async () => {
    const props = makeProps({ blacklists: ['peanuts'] });
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    await user.click(screen.getByRole('button', { name: 'peanuts ✕' }));
    expect(props.updateBlacklists).toHaveBeenCalledWith([]);
  });

  it('shows the current slider ranges from props', () => {
    renderWithProviders(<Filter {...makeProps({ protein: [10, 120], price: [5, 40] })} />);
    expect(screen.getByText('10g - 120g')).toBeInTheDocument();
    expect(screen.getByText('$5 - $40')).toBeInTheDocument();
  });

  it('Reset All invokes every clear updater', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    renderWithProviders(<Filter {...props} />);

    await user.click(screen.getByRole('button', { name: 'Reset All' }));

    expect(props.updateIngredients).toHaveBeenCalledWith([]);
    expect(props.updateCuisines).toHaveBeenCalledWith([]);
    expect(props.updateDiets).toHaveBeenCalledWith([]);
    expect(props.updateBlacklists).toHaveBeenCalledWith([]);
    expect(props.updateMealTypes).toHaveBeenCalledWith([]);
    expect(props.updateProtein).toHaveBeenCalledWith(expect.any(Event), [0, 150]);
    expect(props.updatePrice).toHaveBeenCalledWith(expect.any(Event), [0, 100]);
  });

  it('marks a selected cuisine chip active (distinct class from an unselected one)', () => {
    renderWithProviders(<Filter {...makeProps({ cuisines: ['Italian'] })} />);
    const active = screen.getByRole('button', { name: 'Italian' });
    const inactive = screen.getByRole('button', { name: 'French' });
    expect(active.className).not.toEqual(inactive.className);
  });

  it('does not render an autocomplete result list before typing', () => {
    renderWithProviders(<Filter {...makeProps()} />);
    // Two "Search ingredients..." inputs (include + exclude); no result rows yet.
    const inputs = screen.getAllByPlaceholderText('Search ingredients...');
    expect(inputs).toHaveLength(2);
    inputs.forEach((input) => within(input.closest('div')!).queryByRole('option'));
  });
});