---
name: e2e-tests
description: Write, run, or debug the Playwright end-to-end suite in e2e/ — the browser tests that drive the real app against the Firebase emulators with all external services stubbed. Use when adding UI coverage for a feature, when an E2E test fails or flakes, when changing app code that the suite drives (selectors, nav, auth, drag-and-drop), or when asked to run npm run test:e2e. Covers the fixtures, seeding, stubbing, selector conventions, and the specific races that make this app's tests flaky.
---

# E2E tests (Playwright)

Full reference: `e2e/README.md`. This is the working procedure.

## Running

```
npm run test:e2e                  # everything: emulators + both projects
npx playwright test <path>        # one spec, emulators must already be up
npm run test:e2e:report           # last HTML report
```

To iterate, start the emulators once and use `npx playwright test` directly:

```
firebase emulators:start --config firebase.emulator.json --only auth,firestore --project demo-forkyeah-test
```

`npm run test:e2e` wraps Playwright in `emulators:exec`, so it will fail if
emulators are already listening on 8080/9099. Stop them first.

Note `--` args do NOT reach Playwright through `npm run test:e2e` — they go to
the `firebase` CLI. Run `npx playwright test` directly to pass flags.

## Adding a spec

1. Put it under `e2e/specs/<area>/`. A spec named `*.mobile.spec.ts` runs only in
   the mobile project; everything else runs only in desktop.
2. Import from `../../support/test` — never from `@playwright/test` directly, or
   you lose the stub and user fixtures.
3. Take `app` for signed-in, `page` + `stubs` for signed-out. `void stubs` when you
   need the stubs installed but do not assert on them.
4. Navigate with `gotoHydrated`, never `page.goto`.
5. Seed state with `adminDb` (see existing `seedMyRecipe`/`seedList` helpers in the
   specs). Click only the behaviour under test.
6. Reuse the page objects in `e2e/support/pages/` and extend them rather than
   inlining selectors in a spec.

## Before claiming a test failure is an app bug

Reproduce it in isolation first — most failures here are test bugs, in this order
of likelihood:

1. Missing `gotoHydrated` → click lands pre-hydration, form submits natively.
2. Asserting a Firestore write without `expect.poll`.
3. `await x.count()` used as a guard before the element has rendered.
4. Clicking a toggle that is already active (tabs, folders) — use the idempotent
   helper.
5. Sampling order while a `DragOverlay` clone is still mounted.
6. `getByRole` inside an `aria-hidden` subtree (the closed mobile drawer).

If it survives isolation, run it 5x in a loop before reporting — several real bugs
here are intermittent. State the reproduction rate when you report one.

## Recording an app bug

Do not fix app code from a test task, and do not assert the buggy behaviour as if
it were correct. Add a `test.fixme` that asserts the CORRECT behaviour, with a
comment naming the file, the root cause, and the fix. It flips green when fixed.
If the bug makes an unrelated spec flaky, filter it narrowly and say why in the
comment. Then tell the user.

## Selectors

Roles and visible text first. Add a `data-testid` only when the DOM is genuinely
ambiguous — icon-only buttons, repeated rows, drag handles, identity-carrying
elements. Existing ones are listed in `e2e/README.md`; reuse before inventing.

When adding a testid to app code, keep it attribute-only — no behaviour change.

## Stubs

All external traffic is stubbed in `e2e/support/stubs.ts`. If a new feature calls
something external, add it there rather than letting a test hit the network. Give
it a per-test override on the recorder if a spec needs to vary the response.

Never add a real API key to the E2E env. The one placeholder that exists
(`RESEND_API_KEY`) is there only because four routes construct their Resend client
at module scope and throw on import without it.

## After changing app code the suite drives

Run the affected spec, then the whole suite twice — this suite's failures are
often load-dependent and a single green run proves little. Report exactly which
commands ran.
