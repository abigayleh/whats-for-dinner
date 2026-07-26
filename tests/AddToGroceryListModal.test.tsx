// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
vi.mock('@/app/utils/authedFetch', () => ({ authedFetch: vi.fn() }));

import AddToGroceryListModal from '@/app/components/AddToGroceryList/AddToGroceryListModal';
import type { MergeableIngredient } from '@/app/utils/groceryItemMerge';
import { resetAuth } from '@/tests/setup/authContextMock';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

const LISTS_KEY = ['myGroceryLists', { userId: 'u1' }];
const lists = [{ id: 'list1', name: 'Groceries', userId: 'u1', items: [] }];

const ingredients: MergeableIngredient[] = [
  { name: 'flour', quantity: 2, unit: 'cups' },
  { name: 'sugar', quantity: 1, unit: 'cup' },
];

const checkboxes = () => screen.getAllByRole('checkbox') as HTMLInputElement[];

afterEach(() => resetAuth());

describe('AddToGroceryListModal ingredient checkboxes', () => {
  it('renders one checked checkbox per ingredient', () => {
    renderWithProviders(
      <AddToGroceryListModal open onClose={() => {}} ingredients={ingredients} baseServings={2} initialServings={2} />,
      { seed: [[LISTS_KEY, lists]] }
    );
    expect(checkboxes()).toHaveLength(2);
    expect(checkboxes().every((c) => c.checked)).toBe(true);
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
  });

  it('unchecks an ingredient when its checkbox is clicked', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AddToGroceryListModal open onClose={() => {}} ingredients={ingredients} baseServings={2} initialServings={2} />,
      { seed: [[LISTS_KEY, lists]] }
    );

    await user.click(checkboxes()[0]);

    await waitFor(() => expect(checkboxes()[0].checked).toBe(false));
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
  });
});