import { expect, gotoHydrated, test } from '../../support/test';
import { adminAuth, writeUserProfile } from '../../support/emulator';
import { randomUUID } from 'node:crypto';

const DEMO_EMAIL = 'demo@forkyeah.app';
const DEMO_PASSWORD = 'demo-forkyeah-2026';

test.describe('Landing page', () => {
  test('serves real HTML to a crawler, not an empty body', async ({ request }) => {
    // Guards the regression in CLAUDE.md where AuthProvider gated children on a
    // client-only loading flag and every route shipped an empty <body>.
    const response = await request.get('/');
    expect(response.status()).toBe(200);

    const html = await response.text();
    const body = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
    const visibleText = body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');

    expect(visibleText).toContain('Save recipes, plan your week');
    expect(visibleText).toContain("Everything for the week&#x27;s meals, in one place");
    expect(visibleText.replace(/\s+/g, ' ').trim().length).toBeGreaterThan(200);
  });

  test('offers both a signup and a browse path', async ({ page, stubs }) => {
    void stubs;
    await gotoHydrated(page, '/');
    await expect(page.getByRole('heading', { name: "What's for dinner?", level: 1 })).toBeVisible();

    // exact:true keeps this off the nav's "Browse Recipes" link.
    await page.getByRole('link', { name: 'Browse recipes', exact: true }).click();
    await expect(page).toHaveURL(/\/browse/);

    await gotoHydrated(page, '/');
    await page.getByRole('link', { name: 'Create your account' }).click();
    await expect(page).toHaveURL(/\/signup/);
  });
});

test.describe('Demo auto-login', () => {
  // The demo account is a single shared fixture (its credentials are constants),
  // so these two cannot run against it concurrently.
  test.describe.configure({ mode: 'serial' });

  test('signs the visitor straight into the seeded demo account', async ({ page, stubs }) => {
    void stubs;
    await ensureDemoUser();

    await gotoHydrated(page, '/demo');
    await page.waitForURL('**/savedRecipes');
    await expect(page.getByRole('button', { name: 'Logout' }).first()).toBeVisible();
  });

  test('reports failure rather than hanging when the demo account is missing', async ({
    page,
    stubs,
  }) => {
    void stubs;
    await deleteDemoUser();

    await gotoHydrated(page, '/demo');
    await expect(page.getByText(/Could not open the demo right now/)).toBeVisible();
  });
});

async function ensureDemoUser() {
  let uid: string;
  try {
    const existing = await adminAuth.getUserByEmail(DEMO_EMAIL);
    await adminAuth.updateUser(existing.uid, { password: DEMO_PASSWORD });
    uid = existing.uid;
  } catch {
    const created = await adminAuth.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      displayName: 'Demo Cook',
    });
    uid = created.uid;
  }
  await writeUserProfile({ uid, email: DEMO_EMAIL, name: 'Demo Cook', familyId: randomUUID() });
}

async function deleteDemoUser() {
  try {
    const existing = await adminAuth.getUserByEmail(DEMO_EMAIL);
    await adminAuth.deleteUser(existing.uid);
  } catch {
    // already absent
  }
}
