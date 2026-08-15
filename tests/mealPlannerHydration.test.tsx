// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { resetAuth, setAuth } from '@/tests/setup/authContextMock';

vi.mock('@/app/AuthContext', () => import('@/tests/setup/authContextMock'));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/mealPlanner',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/app/utils/authedFetch', () => ({
  authedFetch: vi.fn(async () => ({ ok: true, json: async () => ({ plans: [] }) })),
}));

import MealPlanner from '@/app/mealPlanner/page';

afterEach(() => {
  resetAuth();
  vi.useRealTimers();
});

const tree = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MealPlanner />
  </QueryClientProvider>
);

// The page is statically prerendered, so its HTML is built on one date and viewed on
// another. Anything date-derived in that HTML mismatches on hydration.
describe('meal planner against a stale prerender', () => {
  it('prerenders no week, so hydration weeks later still matches', async () => {
    setAuth({
      user: { uid: 'u1' },
      getUserRecipes: vi.fn(async () => []),
      getMyRecipes: vi.fn(async () => []),
      getUserFolders: vi.fn(async () => []),
    });

    vi.setSystemTime(new Date('2026-08-01T12:00:00'));
    const serverHtml = renderToString(tree());
    vi.useRealTimers();

    expect(serverHtml).not.toMatch(/[A-Z][a-z]{2} \d+ - \d+, \d{4}/);

    const container = document.createElement('div');
    container.innerHTML = serverHtml;
    document.body.appendChild(container);

    const hydrationErrors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => {
      if (/hydrat/i.test(String(args[0]))) hydrationErrors.push(String(args[0]));
    });

    await act(async () => {
      hydrateRoot(container, tree());
    });

    expect(hydrationErrors).toEqual([]);

    // The calendar fills in after mount, and its cells still open the picker.
    const cells = [...container.querySelectorAll('[role="button"][aria-disabled="false"]')];
    expect(cells.length).toBeGreaterThan(0);

    await act(async () => {
      (cells[cells.length - 1] as HTMLElement).click();
    });

    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    spy.mockRestore();
  });
});
