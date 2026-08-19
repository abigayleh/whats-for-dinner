import type { Page, Route } from '@playwright/test';
import { ALL_SUMMARIES, AUTOCOMPLETE, DETAILS, SUMMARIES } from '../fixtures/spoonacular';

/** Everything a spec might want to assert about traffic the app tried to send. */
export type StubRecorder = {
  emails: { route: string; body: unknown }[];
  /** Reset-link requests (POST /api/passwordUpdate); GET/PATCH still run for real. */
  passwordResets: { email: string }[];
  imports: { url: string }[];
  categoryRequests: { items: string[] }[];
  /** Overridable per test — set before the action that triggers the call. */
  categoryResponse: Record<string, string>;
  importResponse: Record<string, unknown>;
  spoonacularDown: boolean;
};

export function createRecorder(): StubRecorder {
  return {
    emails: [],
    passwordResets: [],
    imports: [],
    categoryRequests: [],
    categoryResponse: {},
    // Shape per ImportedRecipe in app/components/recipeForm/useRecipeImport.ts.
    importResponse: {
      title: 'Imported Sheet Pan Chicken',
      servings: 4,
      ingredients: [
        { name: 'chicken thighs', quantity: 2, unit: 'lbs' },
        { name: 'baby potatoes', quantity: 1, unit: 'lb' },
        { name: 'olive oil', quantity: 2, unit: 'tablespoons' },
      ],
      steps: [
        { text: 'Heat the oven to 425F.' },
        { text: 'Toss everything on a sheet pan.' },
        { text: 'Roast 35 minutes.' },
      ],
    },
    spoonacularDown: false,
  };
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

// 1x1 transparent PNG — recipe card images must resolve or cards render broken
// and the network idles slowly, but the bytes are irrelevant to any assertion.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const idsFromUrl = (url: string) =>
  (new URL(url).searchParams.get('ids') || '').split(',').map((s) => s.trim()).filter(Boolean);

/**
 * Installs every external-service stub on a page. Spoonacular is called straight
 * from the browser, so one route layer covers it; the app's own AI/email/import
 * routes are intercepted at the same layer because their upstreams need secrets.
 */
export async function installStubs(page: Page, rec: StubRecorder) {
  // next/image fetches the source URL *server-side*, where a browser route can't
  // reach it, so the optimizer endpoint is stubbed alongside the direct host.
  const servePixel = (route: Route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
  await page.route('**://img.spoonacular.test/**', servePixel);
  await page.route('**/_next/image**', servePixel);

  await page.route('**://api.spoonacular.com/**', async (route) => {
    if (rec.spoonacularDown) return json(route, { message: 'quota' }, 402);

    const url = route.request().url();

    if (url.includes('/recipes/random')) return json(route, { recipes: ALL_SUMMARIES });

    if (url.includes('/recipes/complexSearch')) {
      const query = (new URL(url).searchParams.get('query') || '').toLowerCase();
      const results = query
        ? ALL_SUMMARIES.filter((r) => r.title.toLowerCase().includes(query))
        : ALL_SUMMARIES;
      return json(route, { results, totalResults: results.length });
    }

    if (url.includes('/recipes/informationBulk')) {
      return json(route, idsFromUrl(url).map((id) => DETAILS[id]).filter(Boolean));
    }

    const single = url.match(/\/recipes\/(\d+)\/information/);
    if (single) {
      const detail = DETAILS[single[1]];
      return detail ? json(route, detail) : json(route, { message: 'not found' }, 404);
    }

    if (url.includes('/food/ingredients/autocomplete')) {
      const query = (new URL(url).searchParams.get('query') || '').toLowerCase();
      return json(route, AUTOCOMPLETE.filter((i) => i.name.includes(query)));
    }

    return json(route, {});
  });

  // The Express side-proxy (server.js) is not started by `npm run dev`; stub it
  // so any component reaching for it gets an answer instead of a hung request.
  await page.route('**://127.0.0.1:5001/**', (route) => json(route, AUTOCOMPLETE));
  await page.route('**://localhost:5001/**', (route) => json(route, AUTOCOMPLETE));

  await page.route('**/api/groceryCategories', async (route) => {
    const body = route.request().postDataJSON() as { items?: string[] } | null;
    rec.categoryRequests.push({ items: body?.items ?? [] });
    return json(route, { categories: rec.categoryResponse });
  });

  await page.route('**/api/emails/**', async (route) => {
    const url = new URL(route.request().url());
    rec.emails.push({ route: url.pathname, body: route.request().postDataJSON() });
    return json(route, { success: true });
  });

  // Only the reset-link request is stubbed (it needs Resend). Token validation
  // and the password change itself are left to run against the emulator.
  await page.route('**/api/passwordUpdate*', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataJSON() as { email?: string } | null;
    rec.passwordResets.push({ email: body?.email ?? '' });
    return json(route, { success: true });
  });

  // Cannot be exercised for real: app/lib/safeUrl.ts blocks private addresses,
  // so a locally-served fixture page would be rejected by design.
  await page.route('**/api/recipeImport', async (route) => {
    const body = route.request().postDataJSON() as { url?: string } | null;
    rec.imports.push({ url: body?.url ?? '' });
    return json(route, rec.importResponse);
  });
}
