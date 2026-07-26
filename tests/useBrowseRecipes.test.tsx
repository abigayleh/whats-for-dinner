// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';

import { useBrowseRecipes } from '@/app/hooks/useBrowseRecipes';

type Api = ReturnType<typeof useBrowseRecipes>;

// Captures the hook's public API and attaches loadMoreRef to a real node so the
// IntersectionObserver effect actually subscribes (append only fires through it).
let latestApi: Api;
function Harness() {
  latestApi = useBrowseRecipes();
  return React.createElement('div', { ref: latestApi.loadMoreRef });
}

// The hook creates a new IntersectionObserver each time fetchRecipes changes; keep the
// most recent callback so triggering it simulates the sentinel scrolling into view.
let ioCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;
class MockIntersectionObserver {
  constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
    ioCallback = cb;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

const validRecipe = (id: number) => ({ id, title: `R${id}`, image: `https://img.test/${id}.jpg` });
const noImageRecipe = (id: number) => ({ id, title: `R${id}`, image: '' });

const jsonResponse = (data: unknown) => Promise.resolve({ json: () => Promise.resolve(data) });

let fetchMock: ReturnType<typeof vi.fn>;
// FIFO queue of responses for complexSearch (filtered) calls.
let complexSearchQueue: unknown[];

beforeEach(() => {
  ioCallback = null;
  complexSearchQueue = [];
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver as unknown as typeof IntersectionObserver);
  fetchMock = vi.fn((url: string) => {
    if (typeof url === 'string' && url.includes('complexSearch')) {
      return jsonResponse(complexSearchQueue.shift() ?? { results: [] });
    }
    // random (empty-filter) endpoint — keep the default view empty for these tests
    return jsonResponse({ recipes: [] });
  });
  vi.stubGlobal('fetch', fetchMock);
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

const complexSearchCalls = () =>
  fetchMock.mock.calls.map((c) => c[0] as string).filter((u) => u.includes('complexSearch'));

// Mount, wait out the initial (empty-filter) random load, then switch to a filtered
// query so subsequent fetches go through the complexSearch/offset path.
async function mountWithFilter() {
  render(React.createElement(Harness));
  await waitFor(() => expect(latestApi.loading).toBe(false), { timeout: 6000 });

  act(() => latestApi.filterProps.updateIngredients(['chicken']));
  await waitFor(() => expect(complexSearchCalls().length).toBeGreaterThanOrEqual(1), { timeout: 6000 });
}

describe('useBrowseRecipes', () => {
  it('dedupes recipes by id across appended pages', async () => {
    complexSearchQueue = [
      { results: Array.from({ length: 20 }, (_, i) => validRecipe(i + 1)) }, // ids 1..20
      { results: Array.from({ length: 20 }, (_, i) => validRecipe(i + 11)) }, // ids 11..30 (overlap 11..20)
    ];

    await mountWithFilter();
    await waitFor(() => expect(latestApi.recipeList).toHaveLength(20), { timeout: 6000 });

    // Trigger the infinite-scroll sentinel to append the second page.
    await act(async () => {
      ioCallback?.([{ isIntersecting: true }]);
    });

    await waitFor(() => expect(complexSearchCalls().length).toBe(2), { timeout: 6000 });
    await waitFor(() => expect(latestApi.recipeList).toHaveLength(30), { timeout: 6000 });

    const ids = latestApi.recipeList.map((r) => r.id);
    expect(new Set(ids).size).toBe(30);
  });

  it('advances the paging offset by the raw page length, not the filtered length', async () => {
    // Page 1: 20 raw rows, but 8 have no valid image and get filtered out of the view.
    const page1 = [
      ...Array.from({ length: 12 }, (_, i) => validRecipe(i + 1)),
      ...Array.from({ length: 8 }, (_, i) => noImageRecipe(i + 100)),
    ];
    complexSearchQueue = [
      { results: page1 },
      { results: Array.from({ length: 20 }, (_, i) => validRecipe(i + 200)) },
    ];

    await mountWithFilter();
    // Only the 12 image-bearing rows are shown, proving raw !== filtered length.
    await waitFor(() => expect(latestApi.recipeList).toHaveLength(12), { timeout: 6000 });

    await act(async () => {
      ioCallback?.([{ isIntersecting: true }]);
    });

    await waitFor(() => expect(complexSearchCalls().length).toBe(2), { timeout: 6000 });

    const [firstUrl, secondUrl] = complexSearchCalls();
    expect(firstUrl).toContain('offset=0');
    // Offset advances by the raw page size (20), not the 12 rows actually kept.
    expect(secondUrl).toContain('offset=20');
  });
});
