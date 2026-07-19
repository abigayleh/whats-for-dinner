# CLAUDE.md

## Feature Development Process

Before writing any code for a new feature:
1. Ask clarifying questions until you are 95% confident in the requirements
2. State your intended approach and wait for confirmation before proceeding
3. List all edge cases you've identified and confirm the handling approach with me

Do not write code until this process is complete.

---

## Code Style

### General
- Simple, readable code — optimized for skimming
- Files should be short and concise
- Comments: max 2 lines, only when non-obvious
- Less code is better

### Dependencies
- Avoid adding new dependencies unless absolutely necessary

### Reusability
- Repeated functions → extract to a `hooks/` file and import
- Repeated components → extract to `components/` and reuse
- Never duplicate logic or JSX

### Components
- Complex components or functions → move to their own file in a dedicated folder
- Keep files focused on one responsibility

### Styling
- Minimal styles — only write CSS that overrides a non-default value
- Repeated styles → move to a global stylesheet and reuse via class names
- Prefer global styles over scoped/inline styles
- No style duplication

## Codebase Exploration & Knowledge Sharing

Before starting non-trivial work, especially in an unfamiliar part of the codebase, explore first:

1. **Orient yourself.** Check `package.json`/`pyproject.toml`/etc., directory structure, entry points, and existing tests to understand how the project is organized before editing anything.
2. **Verify, don't assume.** If existing docs (including this file) conflict with what you find in the code, trust the code and flag the discrepancy.
3. **Record what you learn.** After exploring, update this file with anything a future agent would benefit from knowing, such as:
   - Non-obvious architecture or data flow (e.g. "auth logic lives in `lib/auth/`, not `middleware/`")
   - Naming conventions or patterns that aren't self-evident
   - Gotchas, footguns, or things that look wrong but are intentional
   - Where key config, env vars, or feature flags are defined
   - Commands for build/test/lint if not already documented

### Rules for writing to this file
- **Be concise.** One or two lines per finding. This file is a map, not a diary.
- **Update, don't just append.** If a note here is outdated or wrong, fix or remove it rather than adding a contradicting note below it.
- **Only write things that generalize.** Task-specific notes belong in commit messages or PR descriptions, not here.
- **Prefer pointers over duplication.** Link to the relevant file/dir instead of copying code or explaining logic that's clear from reading the file itself.

---

## Architecture Map

### Stack
- Next.js 16 App Router (`app/`), TypeScript (some legacy `.js` under `app/auth/`), Turbopack dev server.
- Styling: Tailwind + SCSS Modules (`*.module.scss`); shared CSS vars (brand/surface/text colors) in `app/globals.css` — reuse these instead of new hex values.
- UI atoms from `@mui/material` (Modal, IconButton, sliders, etc.). No generic Accordion/Collapsible component exists yet, though `@mui/material` includes one if needed.
- Server state: TanStack React Query (`app/queryProvider.tsx`). Auth/user/family/recipe state: custom `AuthContext` (`app/AuthContext.js`), not Redux/Zustand.
- **No Prisma/SQL.** Backend is Firebase: Firestore (data) + Firebase Auth. Client init `app/firebaseConfig.js`; admin (server routes) `app/lib/firebaseAdmin.ts`.
- Drag-and-drop: `@dnd-kit/core`+`sortable`+`utilities` already installed and used in `app/components/recipeFolders/` — reuse this, don't add a new DnD lib.
- Vitest, tests in `tests/`. `npm test` wraps `vitest run` in `firebase emulators:exec` — `tests/familySharing.test.ts` needs the Firestore emulator (port 8080) and fails with ECONNREFUSED under a bare `npx vitest run`; pure-logic tests run fine bare. `npm run lint` is **broken** (Next 16 removed `next lint`).
- Dev: `npm run dev` (port 3000). `server.js` is a separate Express proxy (port 5001, Spoonacular ingredient autocomplete) — not started by `npm run dev`, run manually if needed. Deployed on Netlify.

### Folder structure
- `components/` (repo root) — truly global UI atoms: `RecipeCard/`, `RecipeRating/`, `Menu.tsx`, `BackButton/`, `IngredientLinesEditor/`, `StepsEditor/`, `RecipeNotes/`, `BrowseRecipes*`. **There is no `UnitSelect` and no unit dropdown anywhere** — units are only ever parsed out of free text (`app/utils/parseIngredientLine.ts` owns the `UNIT_ALIASES` vocabulary, a map not an ordered list). MUI supplies `Modal`/`Checkbox`/`IconButton` only; every `<select>` in the app is plain HTML.
- `app/components/` — shared within a feature area but not global: `recipeFolders/` (folder tabs/search/order), `recipeForm/`, `recipeBrowser/` (the shared filter-tabs header + card-grid section + `useRecipeBrowser` selection hook, consumed by both Saved Recipes and the Meal Planner picker).
- `app/<route>/components/` and `app/<route>/hooks/` — per-route pieces (e.g. `app/savedRecipes/`, `app/mealPlanner/`, `app/myGroceryLists/`, `app/myRecipe/[id]/`).
- `app/auth/useRecipeApi.js` — central Firestore CRUD for recipes/folders/meal plans (React Query mutations). `app/auth/useUserDataContext.js` — users/families Firestore logic.
- No `middleware.ts`; route protection is per-page (`useAuth()` + `router.replace` if no user).

### Data model (Firestore collections, no schema file — source of truth is `useRecipeApi.js`)
- `recipes` — custom "My Recipes" (`CustomRecipe`: id, name, steps[], ingredients[], servings, `order`).
- `userRecipes` — per-user favorite/wantToTry/rating/notes join, doc id `${userId}_${recipeId}` (or `_my_` for custom). Has `favoriteOrder`/`wantToTryOrder` (separate fields — a recipe can be in both lists at different positions). **Deleted entirely** once favorite/wantToTry/rating/notes are all empty (`isUserRecipeDataEmpty` in `useRecipeApi.js`) — don't assume a doc always exists for a given recipeId.
- `folders` — `{name, userId, order, recipes: {recipeId, isMyRecipe}[]}`. `order` is stamped on every reorder (see `useFolderOrdering.ts` — the visible list re-sorts by this field every render, so reordering the array alone does nothing; must stamp `order` too). Recipes inside a folder have no per-recipe order field — array position **is** the order, rewritten wholesale via `reorderFolderRecipes`.
- `userMealPlans` (written by `useRecipeApi.js`) vs `mealPlans` (separate collection via `app/api/mealPlans/route.ts`) — two related collections exist; verify which is authoritative before touching meal plan code.
- `groceryLists` — `{userId, name, order?, items: {name, checked, category?}[]}`, via REST routes `app/api/myGroceryLists/[/[id]|/reorder]` + React Query (the one area not calling Firestore directly from a hook). No more per-list detail route — items are edited inline from the expanded card on the index page. Item order **is** array position (rewritten wholesale by PATCH, which strips blank-named items — trust the response over the sent array). `order` is absent until the first drag-reorder stamps the visible set; `sortLists` in `page.tsx` treats missing `order` as "last, oldest-first by `createdAt`", so no backfill is needed. Empty lists (zero items) are valid. Item `name` is free text but recipe-added items are written as **`Flour (2 cups)`** — see `app/utils/groceryItemMerge.ts`, which is the only source of that format (`formatIngredientLine` in `parseIngredientLine.ts` renders the *other* shape, `2 cups flour`, for the recipe edit form — don't cross the two). It parses both shapes so hand-typed lines still merge; units are stored canonically plural and singularized only for display at quantity ≤ 1. Item `category?` is optional and only appears once Auto sort has run — the PATCH normalizer validates it against `isGroceryCategory` and **omits the field entirely** when absent (Firestore rejects `undefined`), so any new item shape must be added there or it is silently dropped on the next edit.
- `users`, `families`, `invitations`, `passwordUpdate` — auth/account-related collections.
- **Family gotcha**: a family doc's `users` array holds **plain UID strings** everywhere — normalize any read via `normalizeFamilyUserIds` in `useUserDataContext.js` (older invite writes stored `{userId,...}` objects and broke data-sharing). Joining a family (from an accepted invite) goes through `joinFamily(familyId, {name})`, which replaces the user's `familyId` and adds their UID; it's called client-side from `acceptInvitation/page.tsx` after the user authenticates (existing email → password) or signs up (new email → name+password). `/api/acceptInvitation` is only a token lookup — it does not write.
- **Gotcha**: when resolving a folder/favorite/wantToTry recipe ref that points at a Spoonacular recipe, always keep `recipeId: String(ref.recipeId)` (the value already stored in Firestore) — do NOT rebuild it from the Spoonacular API response's own `.id` field. They're usually equal but aren't guaranteed to be, and a mismatch makes remove/reorder silently no-op against Firestore while still looking right locally. Bit twice by this already.

### Key feature locations (as of 2026-07-03)
- **Folder drag-and-drop**: `app/components/recipeFolders/FolderTabsRow.tsx` (`@dnd-kit`, `DragOverlay`, keyed by stable `item.key` not index) + `useFolderOrdering.ts` (optimistic update + stamps sequential `order` on each item, rolls back with a blocking `alert()` on failure) + persisted via `reorderUserFolders` in `useRecipeApi.js`. The visible-subset-reorder merge lives once in `app/components/recipeBrowser/RecipeBrowserHeader.tsx` (the picker turns reorder off, so it never runs there).
- **Recipe-level drag-and-drop**: `app/savedRecipes/components/SortableRecipeGrid.tsx` (generic, `rectSortingStrategy`) + `app/savedRecipes/hooks/useListOrdering.ts`, used for My Recipes/Favorites/Want to Try/folder-contained recipes in `SavedRecipesSection.tsx`. Persistence: `reorderMyRecipes`/`reorderFavoriteRecipes`/`reorderWantToTryRecipes`/`reorderFolderRecipes` in `useRecipeApi.js`.
- **Recipe card actions**: save/want-to-try/folder buttons live in `components/RecipeRating/RecipeSaveActions.tsx` (extracted from `RecipeRating.tsx`, which now just composes rating+cookTime+`RecipeSaveActions` for Browse Recipes). Saved Recipes cards pass `RecipeSaveActions` via `RecipeCard`'s top-right `.actions` slot (hover-only) instead of the old rating footer — Browse Recipes is unchanged (still uses the `showRating` footer).
- **Search bars**: Browse Recipes uses its own `components/BrowseRecipesToolbar.tsx`. Saved Recipes + Meal Planner share `app/components/recipeFolders/FolderSearchControls.tsx`, all three now say "Search by recipe or ingredient...". `FolderSearchControls` takes `showFolderControls` (default true) to hide the folder-search input + sort `<select>` — both `RecipeBrowserHeader` callers pass `false` (it's hardcoded there now), so only the recipe/ingredient search shows in Saved Recipes and the picker.
- **Grocery lists**: `app/myGroceryLists/page.tsx` — cards collapse/expand inline (no `[id]` route anymore); expanded state renders `components/GroceryListItems.tsx` (interactive checkboxes/auto-growing `<textarea>` names, PATCHes `/api/myGroceryLists/[id]`, updates the `['myGroceryLists', {userId}]` query cache directly). Both lists and items drag-to-reorder via `components/SortableVerticalList.tsx` (generic, `verticalListSortingStrategy`, handle-triggered via a render-prop — **not** `SortableRecipeGrid`, which drags from the whole element and would hijack the item text field). List order is family-shared and persists via `PATCH /api/myGroceryLists/reorder` (batch `order` stamp); item order rides along in the normal items PATCH.
- **Quick add** (`app/myGroceryLists/components/QuickAddModal.tsx` + `app/hooks/useQuickAddItems.ts` + `app/api/quickAddItems/route.ts`): a per-family list of regularly-bought items, editable in the modal and merged into the open list on demand. Storage is **one doc per family**, id = `familyId` from `loadFamilyAccess` (falling back to `user:<uid>` when the user/family docs don't agree) — not the `fetchDocsForFamily` union every other collection uses, because a shared list has one owner, not N. The route is authenticated (`requireUser`, `authedFetch`), unlike its `myGroceryLists` neighbours. Items are grocery **lines** (`Milk (2 gallons)`), same shape as list items, so they round-trip through `lineToIngredient` → `mergeIngredientsIntoItems`. **The header can't do the merge** — see the Auto sort note below; it hands a `{nonce, items}` request down to `GroceryListItems`, which owns the live rows. `mergeIngredientsIntoItems` drops the tag on rows it appends, so the category is re-applied by normalized name afterwards.
- **Grocery list Auto sort**: labels each item with a grocery-store section and reorders the list to match a store walk. `app/utils/groceryCategories.ts` owns the ordered category list + a local keyword dictionary (pure, unit-tested in `tests/groceryCategories.test.ts`); `app/myGroceryLists/hooks/useAutoSortItems.ts` orchestrates dictionary → `POST /api/groceryCategories` → `Other`, caching remote answers per tab. Labels render as a chip per row; the list stays freely drag-reorderable and new items are added unlabelled wherever the user types them.
- **The only AI in this app** is `app/api/groceryCategories/route.ts` — **OpenRouter** (not Claude/OpenAI direct) over plain `fetch`, no SDK. Needs server-side `OPENROUTER_API_KEY` (+ optional `OPENROUTER_MODEL`, default `openai/gpt-4o-mini`); pattern copied from the sibling `ai-chatbot` repo. A missing key or provider outage returns `{categories:{}}` + `warning` (HTTP 200) rather than an error, so Auto sort degrades to dictionary-only instead of failing — **so never cache a category the response didn't contain**, or one outage poisons the session. Note `openai` in `package.json` is an **unused** dependency — nothing imports it.
- **Authenticated routes: `groceryCategories`, `sendReminder`, `sendFamilyInvitation`, `sendOnboardingEmail`, `recipeImport`.** All call `requireUser` (`app/lib/requireUser.ts`) → decoded token or null → `unauthorized()`/`forbidden()`. Clients must call them via `authedFetch` (`app/utils/authedFetch.ts`), which attaches `Authorization: Bearer <token>` from `auth.currentUser` — a bare `fetch` to these now 401s. The **remaining** routes (`myGroceryLists*`, `mealPlans`, `acceptInvitation`, `passwordUpdate`) are still unauthenticated and trust a client-supplied `userId` — anyone can PATCH/DELETE any grocery list by id. Don't copy *those* routes' posture into a new one.
- **Never authorize from a doc the caller can write.** `users/{uid}.familyId` and `.email` are still written client-side, so they are claims, not facts. `loadFamilyAccess` (`app/lib/familyAccess.ts`) is the server's answer: membership requires **both** `users/{uid}.familyId` and `families/{id}.users` to agree (a one-sided claim is rejected), and addresses come from **Firebase Auth** (`adminAuth.getUsers`), never from `users/{uid}.email`. An earlier version read the user doc directly and was bypassable by rewriting your own `familyId`.
- **Family membership is server-only, and both halves matter.** Inviting: `POST /api/invitations` mints the invitation with `familyId` from `loadFamilyAccess(caller)` and a server-side `randomUUID` token. Joining: `PUT /api/acceptInvitation` → `joinFamilyAndConsumeInvitation` (`app/lib/familyJoin.ts`), keyed on the **invitation token** (never a caller-supplied `familyId`), with the caller's *verified token email* required to equal the invitation's. The accept (profile + both family docs + consuming the invitation) is **one `runTransaction`** — the only transaction in the codebase, because piecemeal writes orphaned users and left links replayable.
  **Why both:** the join trusts the invitation, so it is only worth the authorization on the invitation's *creation*. Two earlier attempts failed by authorizing against client-written docs — first `users/{uid}.familyId`, then `invitations/{id}` while `inviteFamilyMember` still wrote it from the browser. Each time the check compared attacker-controlled data to attacker-controlled data, and the tests passed because they mocked exactly what the attacker controls. **Never authorize from a doc the client can write, and check that claim about the doc you're reading.** Client-side `joinFamily`/`joinFamilyCore` and the client invitation write are **deleted** — don't reintroduce a browser path that writes `invitations/` or `families/{id}.users`.
- **`createUserProfile` and `removeFamilyMember` (`useUserDataContext.js`) are the last client-side writes to `families/`.** Neither can add you to someone else's family (one mints your own family, the other only removes a *different* uid). `removeFamilyMember` has no permission check — any member can evict any other (known, unfixed) — but its three writes are now wrapped in a client-side `runTransaction`, so a mid-way failure can't orphan the removed user.
- **App-level authorization is necessary but NOT sufficient — Firestore rules are the real boundary.** With open prod rules an attacker skips every route above and writes `families/{id}.users` straight from the Firebase JS SDK (the web config is public by design, and that is fine — rules are what stop it). `firestore.rules` here is emulator-only (`allow read, write: if true`) and `firebase.json` points a deploy **straight at it**, so `firebase deploy` would publish allow-all over production. **Production rules live in the Firebase console and have never been verified from this repo.** Until they are, treat every server-side check here as defence-in-depth, not a boundary.
- **SSRF guard**: any server-side fetch of a user-supplied URL must go through `fetchPublicText`/`checkPublicUrl` (`app/lib/safeUrl.ts`) — scheme allowlist, private/reserved IP ranges (v4 + every v6 embedding), DNS resolution checked, manual redirects re-validated per hop, timeout covering the body, size cap, and one uniform `BlockedUrlError` so responses can't be used to probe hosts. **Known gap:** DNS rebinding — the address is resolved for the check and again by `fetch`, so a TTL-0 host can swap it in between. Closing that needs connection-level IP pinning (an undici dispatcher).
- **Email bodies**: escape every caller-supplied interpolation with `escapeHtml` (`app/lib/escapeHtml.ts`). Subject lines are deliberately **not** escaped — they aren't markup and escaping renders literal `&amp;`. Tokens in an `href` need `encodeURIComponent` **and** `escapeHtml`: the first keeps it a token, the second stops a quote breaking out of the attribute.
- **Dictionary footgun** (`groceryCategories.ts`): matching is longest-term-first over a space-padded name, so a modifier longer than the head noun wins and mislabels confidently *without* falling through to the model ("almond milk" → Snacks). Multi-word terms like `almond milk`/`chicken stock` are spelled out to defeat this — add the full phrase when a new collision appears. Dictionary keys are normalized through `normalizeIngredientName` at load so singularization can't desync the two sides.
- **Grocery item row footgun**: buttons in an item row need `onMouseDown={e => e.preventDefault()}`. Without it the field blurs → save → `setSaving(true)` disables the button mid-click, so the click never fires (and a late blur-PATCH could resurrect a deleted item).
- **Add to Grocery List** (`app/components/AddToGroceryList/`): the modal's ingredient rows are editable free text. `useAddToGroceryList.ts` keeps edits in `editedLines` keyed by row index and only parses back at submit via `lineToIngredient` — the inverse of `ingredientToLine`, so the pair must stay round-trip stable (tested in `tests/groceryItemMerge.test.ts`). Untouched rows deliberately skip that round-trip and pass their structured data straight through, so rescaling can't drift on fraction formatting. Changing servings **clears every edit** — a deliberate product call, not a bug. A row edited to blank is skipped; text with no readable quantity is added as a bare name.
- **Editable-row footgun**: never wrap a checkbox *and* its text field in one `<label>` — clicking in to edit toggles the checkbox. Wrap only the checkbox (padding + matching negative margin gives it a finger-sized target without changing row height). Watch for bare `input {}` element selectors in row SCSS too: they hit the text field as well as the checkbox.
- **Auto-growing textareas**: `app/hooks/useAutoGrowTextareas.ts` (used by `GroceryListItems.tsx` and the Add to Grocery List modal). `register(key)` returns a fresh ref callback each render, so React re-attaches and heights track the value with no effect; the hook's own listener covers resizes, which re-wrap text *without* re-rendering. Pass `{track: false}` for a drag overlay (it duplicates a live row and would clobber its map entry). Don't hand-roll a fourth copy of this.
- **Recipe Steps + Notes**: rendered separately for custom recipes (`app/myRecipe/[id]/components/RecipeDetails.tsx`) vs. Spoonacular recipes (`app/recipe/[id]/page.tsx`, via `dangerouslySetInnerHTML`). Both now render `components/RecipeNotes/RecipeNotes.tsx` below Steps (autosaves to `userRecipes.notes` on blur) — always shown on My Recipe, gated behind `useIsRecipeSaved` (favorite/wantToTry/in a folder) on the Spoonacular page.
- **Adding and editing a recipe are the same form.** `app/components/recipeForm/RecipeForm.tsx` is the body (basics/ingredients/instructions cards) shared by `/addRecipe` and `/myRecipe/[id]/edit`; the only difference is `showImport`, which adds the Quick import panel (`RecipeImportPanel.tsx` + `useRecipeImport.ts`, link + tesseract.js OCR) on Add only. Each page is a thin shell around it and shares the page chrome via the `recipe-form-page-shell` mixin (`app/styles/_recipeFormPage.scss`) — same mixin-not-shared-class-names trick as `_recipeDetail.scss`. **There is no edit modal** — three near-identical ones were deleted; don't reintroduce one.
- **Shared form state**: `app/hooks/useRecipeForm.ts` holds title/servings/image + the two editors, and `buildPayload()` does validate-then-assemble for every save path. Don't hand-roll a payload or re-validate at a call site.
- **Editing a Spoonacular recipe** (fork): gated like Notes (`useIsRecipeSaved`). The Edit button routes to `/myRecipe/[id]/edit?source=spoonacular`, where `[id]` is a **Spoonacular** id, not a custom-recipe one — `useEditRecipePage.ts` branches on that flag to load via `useRecipeDetails` and pre-fill through `spoonacularToForm.ts` (best-effort HTML → CustomRecipe). Saving calls `convertSpoonacularToMyRecipe` in `useRecipeApi.js`, which creates a new `recipes` doc, migrates the old `userRecipes` doc and any folder refs to point at it, deletes the old Spoonacular-based `userRecipes` doc, and **replaces** to `/myRecipe/[newId]` (the page it came from no longer owns the recipe, so going back to it would be wrong).
- **After any recipe write, call `useClearSavedRecipesCache()`** (`app/hooks/useClearSavedRecipesCache.ts`) — Saved Recipes renders from a per-uid sessionStorage snapshot and will otherwise show stale data on the way back.
- **Saved Recipes filtering**: no more single-tab `activeSection`/`expandedPanel` model. `useSavedRecipesPage.ts` holds `selectedFilterKeys: Set<string>` (`'myRecipes' | 'favorites' | 'wantToTry' | 'folder:<id>'`), toggled via `toggleFilterKey`. A selection is **at most one core tab plus at most one folder** (max size 2) — `toggleFilterKey` evicts the existing key of the same kind, so the three core tabs are mutually exclusive with each other and folders are mutually exclusive with each other, but a core tab and a folder can combine. Exactly one selected = old single-tab behavior (`singleSelectionKey`/`activeFolder`, including drag-to-reorder). Two selected = intersection/AND of the core tab and the folder (`combinedFilterResults`), rendered as a flat grid with no reorder (ambiguous whose order would apply) and no per-category action buttons. Zero selected (click the active tab off) = empty state. Selection persists to `sessionStorage` per-uid; hydration runs it through `normalizeFilterKeys` so stale multi-tab cache entries from the old model can't restore an invalid combo. `FolderTabsRow` takes `isActive(key)` instead of a single `activeKey` so it can highlight multiple tabs. **The filter model + derivations now live in `app/components/recipeBrowser/useRecipeBrowser.ts`** (selection state, `normalizeFilterKeys`/`ALL_KEY`, `singleSelectionKey`/`activeFolder`/`combinedFilterResults`/`allSavedResults`), which `useSavedRecipesPage.ts` composes (passing a sessionStorage persistence adapter) — the Meal Planner picker composes the **same** hook with no persistence (defaults to All, reset on each open), so both pages share one selection model instead of the picker having its own single-select copy. The shared `RecipeBrowserHeader`/`RecipeBrowserSection` gate page-specific behavior with props: Saved Recipes passes `showPageHeader`/`showFolderCrud`/`showSubfolders`/`enableReorder` (+ save-actions/remove-from-folder on the section); the picker passes none and adds `onSelectRecipe` to turn cards into select-buttons. Picker Favorites/Want-to-Try tabs still resolve **Spoonacular saves only** (my-recipe favorites aren't shown there); folders resolve both custom + Spoonacular refs.
- **Immediate list sync on toggle**: `RecipeSaveActions` writes directly to Firestore and has no other channel back to `useSavedRecipesPage`'s local `savedRecipes`/`wantToTry` arrays — it takes optional `onFavoriteChange`/`onWantToTryChange` callbacks (wired in `SavedRecipesSection.tsx` to `handleFavoriteToggled`/`handleWantToTryToggled`) so unselecting from within Favorites/Want to Try removes the card immediately instead of waiting for a refetch.
- **Saved Recipes section titles removed**: `SavedRecipesSection.tsx` no longer renders per-view `<h2>` headings (My Recipes/Favorites/Want to Try/folder name/combined heading) — the active tab highlighting in the header is the only indicator now. The Add Recipe (My Recipes/folder) and Edit/Delete (folder) buttons moved out of Section entirely and live in `SavedRecipesHeader.tsx`'s `trailing` slot on `FolderTabsRow` (`.tabRowActions`, right-aligned via `margin-left: auto`), next to the Create Folder button — conditioned on `singleSelectionKey`/`activeFolder` from the view model.

## Subagents

If you notice a recurring task that would benefit from a dedicated subagent (e.g. a specialized reviewer, tester, or domain-specific helper), proactively create one in `.claude/agents/`. Don't wait to be asked — if you recognize a pattern where a focused subagent would improve quality or efficiency, define it.

When creating a subagent:
- Give it a clear, narrow purpose (single responsibility)
- Use a descriptive filename matching the agent's role (e.g. `test-runner.md`, `code-reviewer.md`)
- Include a concise system prompt defining its scope, tools it should use, and when it should be invoked
- Mention the new agent to me after creating it, and explain why you thought it was needed

## Skills

If you notice a repeatable workflow, convention, or piece of domain knowledge worth capturing, proactively create or update a skill in `.claude/skills/`.

Note: skills live one-per-folder, not in a single file — `.claude/skills/<skill-name>/SKILL.md`.

When creating or updating a skill:
- Give the folder a clear, descriptive name matching what it does (e.g. `.claude/skills/api-conventions/SKILL.md`)
- Start the file with YAML frontmatter (`name`, `description`) — the `description` is what determines when the skill gets auto-loaded, so make it specific about what it covers and when to use it
- Keep the SKILL.md body focused; move detailed reference material into a `references/` subfolder and reusable scripts into `scripts/` so the main file stays lean
- If a skill already exists for the topic, update it in place rather than creating a duplicate
- Mention the new/updated skill to me after saving it, and explain why you thought it was needed