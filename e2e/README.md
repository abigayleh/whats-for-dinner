# End-to-end tests

Playwright driving the real app in Chromium against the Firebase emulators, with
every external service stubbed. 142 tests, ~3 minutes.

```
npm run test:e2e          # the whole suite (starts emulators, then Playwright)
npm run test:e2e:ui       # the same, in Playwright's UI mode
npm run test:e2e:report   # open the last HTML report
```

Needs Java (for the emulators) and `firebase-tools`. Nothing else — no API keys,
no network.

## How a test gets a signed-in app

`e2e/support/test.ts` extends Playwright's `test` with four fixtures:

| Fixture | What it gives you |
|---|---|
| `app` | a page already signed in as a fresh user, sitting on `/browse` |
| `user` | that user's `{uid, email, password, name, familyId}` |
| `stubs` | the recorder for stubbed traffic; installing the stubs is automatic |
| `consoleErrors` | browser console errors collected during the test |

Use `app` for a signed-in test and `page` + `stubs` for a signed-out one. Take
`user` when you need to read or seed Firestore directly.

```ts
test('does the thing', async ({ app, user }) => {
  await seedSomething(user.uid);
  await gotoHydrated(app, '/savedRecipes');
});
```

## Rules that keep this suite green

**Navigate with `gotoHydrated`, never `page.goto`.** A click that lands before the
App Router boots does a native form submit instead of running `onSubmit`, which
looks exactly like a failed login. `gotoHydrated` waits for `window.next.router`.

**One user per test, seeded through the admin SDK.** `globalSetup` wipes the
emulators once; after that nothing wipes, so tests run fully parallel. All app
data is `userId`/`familyId`-scoped, so distinct users cannot collide. Seed
fixtures with `adminDb` rather than clicking through setup — click only the
behaviour under test.

**Assert against Firestore for writes, with `expect.poll`.** Writes are async;
reading immediately after a click is a race. Poll the value you expect, never the
count of something that already has that count.

**`count()` does not auto-wait.** `if (await x.count())` silently skips when the
element has not rendered yet. Wait for a parent to be visible first.

**Toggles need idempotent helpers.** Saved Recipes tabs and folder tabs deselect
when clicked while active, and the selection persists in `sessionStorage` — so
after a reload a plain `.click()` clears it. Use `selectTab`/`selectFolder`; use
`toggleTab` only when the toggle itself is what you are testing.

**Wait out `DragOverlay`.** During a drag, dnd-kit renders a clone of the lifted
element, which duplicates its testid and aria-label. Wait for the expected element
count before sampling order, and pin keyboard drags to `.first()`.

## Selectors

Accessible roles and visible text first. `data-testid` only where the DOM is
genuinely ambiguous — these are the ones that exist:

`recipe-card` (+ `data-recipe-id`), `folder-tab` (+ `data-folder-key`),
`meal-cell` (+ `data-date`, `data-meal`), `grocery-item`, `folder-modal`,
`folder-option`, `save-favorite`, `save-want-to-try`, `save-to-folder`,
`filter-group` (+ `data-group`), `ingredient-suggestion`.

Two traps worth knowing: `getByRole` skips `aria-hidden` subtrees, so it cannot
see anything inside the closed mobile drawer — use a CSS locator there. And MUI's
`Rating` radios are visually hidden; click the `<label>` that precedes the input
with the value you want.

## Stubs

Everything external is intercepted in the browser (`e2e/support/stubs.ts`):
Spoonacular (random, complexSearch, information, informationBulk, autocomplete),
`/_next/image`, the app's own `/api/groceryCategories`, `/api/emails/*`,
`/api/recipeImport`, and `POST /api/passwordUpdate`. GET/PATCH on
`passwordUpdate` run for real against the emulator.

Per-test overrides live on the `stubs` fixture: `categoryResponse`,
`importResponse`, `spoonacularDown`. Assertions read `stubs.emails`,
`stubs.imports`, `stubs.categoryRequests`, `stubs.passwordResets`.

`/api/recipeImport` cannot be exercised for real: `app/lib/safeUrl.ts` blocks
private addresses by design, so a locally served fixture page would be rejected.

## Known app bugs, recorded as `test.fixme`

These fail today and are skipped. Fixing the app flips them green — do not delete
them.

| Where | Bug |
|---|---|
| `auth/passwordReset.spec.ts` | `newPassword` hides the form on any `error`, including client-side validation, so one typo dead-ends the reset |
| `myRecipes/addEditDelete.spec.ts` | an empty Add Recipe form saves `{name: '', ingredients: []}` and redirects as if it worked |
| `smoke/routes.spec.ts` | `/addRecipe` throws a React hydration mismatch — dnd-kit's `DndContext` derives `aria-describedby` from a module counter |
| `grocery/lists.spec.ts` | grocery item saves PATCH the whole array per blur with no sequencing; two quick edits can commit out of order and drop one (intermittent, ~1 run in 5) |

Two more findings are documented in comments rather than fixmes: four API routes
construct `new Resend(...)` at module scope (which also fails `npm run build`
without a key), and `sendFamilyInvitation`/`sendOnboardingEmail` hardcode the
production URL instead of reading `NEXT_PUBLIC_APP_URL`.

## Why `next dev` and not a production build

`NEXT_PUBLIC_USE_EMULATOR` is inlined at build time, so an emulator-wired
production bundle would exist on disk and could be deployed by mistake. The dev
server reads it at runtime. The cost is on-demand compilation: `globalSetup`
warms every route to keep that off the critical path, and the two import tests
carry a longer click timeout.
