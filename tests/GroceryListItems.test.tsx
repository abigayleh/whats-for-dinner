// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));

// The row editor persists via useUpdateGroceryListItems → authedFetch(PATCH).
// Stub authedFetch so nothing hits the network; it returns the server's echo.
const authedFetch = vi.fn(async (_url: string, _init: RequestInit) => ({
  ok: true,
  json: async () => ({ items: [] }),
}));
vi.mock('@/app/utils/authedFetch', () => ({
  authedFetch: (url: string, init: RequestInit) => authedFetch(url, init),
}));

import GroceryListItems from '@/app/myGroceryLists/components/GroceryListItems';
import { resetAuth } from '@/tests/setup/authContextMock';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

type Item = { name: string; checked: boolean; category?: string };

function makeList(items: Item[]) {
  return { id: 'list-1', name: 'Groceries', userId: 'u1', items };
}

function renderList(items: Item[], over: Record<string, unknown> = {}) {
  return renderWithProviders(
    <GroceryListItems
      list={makeList(items)}
      autoSortSignal={0}
      onSortingChange={vi.fn()}
      onQuickAddHandled={vi.fn()}
      {...over}
    />
  );
}

// Parse the items array out of the last PATCH body sent to authedFetch.
function lastPatchedItems(): Item[] {
  const call = authedFetch.mock.calls.at(-1);
  return JSON.parse((call?.[1] as RequestInit).body as string).items;
}

afterEach(() => {
  resetAuth();
  authedFetch.mockClear();
});

describe('GroceryListItems', () => {
  it('renders a textarea per item showing its name', () => {
    renderList([
      { name: 'milk', checked: false },
      { name: 'eggs', checked: false },
    ]);
    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(2);
    expect(screen.getByDisplayValue('milk')).toBeInTheDocument();
    expect(screen.getByDisplayValue('eggs')).toBeInTheDocument();
  });

  it('renders a single blank row when the list has no items', () => {
    renderList([]);
    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toHaveValue('');
  });

  it('checking an item removes it (check = done) and persists the remaining items', async () => {
    const user = userEvent.setup();
    renderList([
      { name: 'milk', checked: false },
      { name: 'eggs', checked: false },
    ]);

    await user.click(screen.getByRole('checkbox', { name: 'check off milk' }));

    await waitFor(() => expect(screen.queryByDisplayValue('milk')).not.toBeInTheDocument());
    expect(screen.getByDisplayValue('eggs')).toBeInTheDocument();

    expect(authedFetch).toHaveBeenCalledWith('/api/myGroceryLists/list-1', expect.objectContaining({ method: 'PATCH' }));
    expect(lastPatchedItems()).toEqual([{ name: 'eggs', checked: false }]);
  });

  it('deleting the only item leaves a fresh blank row and persists an empty list', async () => {
    const user = userEvent.setup();
    renderList([{ name: 'milk', checked: false }]);

    await user.click(screen.getByRole('button', { name: 'Delete milk' }));

    await waitFor(() => expect(screen.queryByDisplayValue('milk')).not.toBeInTheDocument());
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(lastPatchedItems()).toEqual([]);
  });

  it('editing an item name persists the new name on blur', async () => {
    const user = userEvent.setup();
    renderList([{ name: 'milk', checked: false }]);

    const input = screen.getByDisplayValue('milk');
    await user.clear(input);
    await user.type(input, 'bread');
    await user.tab();

    await waitFor(() => expect(authedFetch).toHaveBeenCalled());
    expect(lastPatchedItems()).toEqual([{ name: 'Bread', checked: false }]);
  });

  it('capitalizes a typed item name as it is typed', async () => {
    const user = userEvent.setup();
    renderList([]);

    const input = screen.getAllByRole('textbox')[0];
    await user.type(input, 'oat milk');

    expect(input).toHaveValue('Oat milk');
  });

  it('does not persist when a name is edited to blank (blank rows are skipped)', async () => {
    const user = userEvent.setup();
    renderList([{ name: 'milk', checked: false }]);

    const input = screen.getByDisplayValue('milk');
    await user.clear(input);
    await user.tab();

    expect(authedFetch).not.toHaveBeenCalled();
  });

  it('does not persist when the name is unchanged on blur', async () => {
    const user = userEvent.setup();
    renderList([{ name: 'milk', checked: false }]);

    const input = screen.getByDisplayValue('milk');
    await user.click(input);
    await user.tab();

    expect(authedFetch).not.toHaveBeenCalled();
  });

  it('preventDefaults the mousedown on a row button so the field keeps focus (click still fires)', () => {
    renderList([{ name: 'milk', checked: false }]);
    const deleteButton = screen.getByRole('button', { name: 'Delete milk' });

    const event = createEvent.mouseDown(deleteButton);
    fireEvent(deleteButton, event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('disables the Send-to-top button on the first item', () => {
    renderList([
      { name: 'milk', checked: false },
      { name: 'eggs', checked: false },
    ]);
    expect(screen.getByRole('button', { name: 'Send milk to top' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send eggs to top' })).toBeEnabled();
  });

  it('sends an item to the top and persists the new order', async () => {
    const user = userEvent.setup();
    renderList([
      { name: 'milk', checked: false },
      { name: 'eggs', checked: false },
    ]);

    await user.click(screen.getByRole('button', { name: 'Send eggs to top' }));

    await waitFor(() => expect(authedFetch).toHaveBeenCalled());
    expect(lastPatchedItems()).toEqual([
      { name: 'eggs', checked: false },
      { name: 'milk', checked: false },
    ]);
  });

  it('renders a category chip only for items with a valid category', () => {
    renderList([
      { name: 'milk', checked: false, category: 'Dairy & Eggs' },
      { name: 'mystery', checked: false, category: 'NotARealSection' },
    ]);
    const milkRow = screen.getByDisplayValue('milk').closest('div');
    expect(within(milkRow as HTMLElement).getByText('Dairy & Eggs')).toBeInTheDocument();
    expect(screen.queryByText('NotARealSection')).not.toBeInTheDocument();
  });
});
