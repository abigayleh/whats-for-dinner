# What's for Dinner? 🍴

A family recipe box, meal planner, and smart grocery-list app. Save recipes you find online or add your own, organize them into folders, plan your week, and turn it all into a shared grocery list — with everything synced across your household.

> Repo: **fork-yeah** · Package: `hammy-eats`

---

## Features

- **Recipe box** — Add your own recipes or save ones from the web. Organize them into folders (with subfolders), keep **Favorites** and **Want to Try** lists, add **star ratings** and **notes**.
- **Fork any recipe** — Turn a web recipe into your own fully editable copy and tweak it however you like.
- **Quick import** — Start a recipe from a **link** or a **photo** (OCR), then review and adjust before saving.
- **Meal planner** — Pick recipes into a plan for the week.
- **Smart grocery lists** — Auto-build a list from your recipes, drag to reorder, and use **Auto sort** to group items by grocery-store section for a faster shop. Quick-add your regulars, and check items off as you go.
- **Family sharing** — Invite your household; recipes, folders, and grocery lists are shared across the whole family in real time.

## Tech stack

- **[Next.js 16](https://nextjs.org)** (App Router, Turbopack) + **TypeScript**
- **[Firebase](https://firebase.google.com)** — Firestore (data) + Firebase Auth, with the Admin SDK on server routes
- **[TanStack React Query](https://tanstack.com/query)** for server state, with an optimistic cache-as-source-of-truth pattern
- **[MUI](https://mui.com)** + **Tailwind** + SCSS Modules for UI, **[@dnd-kit](https://dndkit.com)** for drag-and-drop
- **External services** — [Spoonacular](https://spoonacular.com/food-api) (recipe data), [OpenRouter](https://openrouter.ai) (AI grocery categorization), [Resend](https://resend.com) (transactional email), Tesseract.js (photo OCR)
- **Testing** — [Vitest](https://vitest.dev) against the Firebase emulator · Deployed on **Netlify**

## Getting started

**Prerequisites:** Node.js 18+ and a Firebase project.

```bash
git clone https://github.com/abigayleh/fork-yeah.git
cd fork-yeah
npm install
```

Create a `.env.local` in the project root:

```bash
# Firebase Admin (server) — from your Firebase service account
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Recipe data (client)
NEXT_PUBLIC_SPOONACULAR_API_KEY=your-spoonacular-key
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Transactional email
RESEND_API_KEY=your-resend-key
RESEND_FROM_EMAIL=you@yourdomain.com

# AI grocery categorization (optional — falls back to a local dictionary)
OPENROUTER_API_KEY=your-openrouter-key
OPENROUTER_MODEL=openai/gpt-4o-mini

# Demo account (optional — the /demo auto-login link; public by design)
NEXT_PUBLIC_DEMO_EMAIL=demo@forkyeah.app
NEXT_PUBLIC_DEMO_PASSWORD=demo-forkyeah-2026
```

> The Firebase **client** config lives in `app/firebaseConfig.js` (these values are public by design). Never commit `.env.local` — secrets belong there, and it's gitignored.

## Demo account

Share `/demo` and visitors auto-login to a shared, pre-seeded demo account to explore the app. The credentials are intentionally public (the browser signs in with them). Create/reset the account and its data with:

```bash
node --env-file=.env.local scripts/seedDemo.mjs
```

The script is idempotent — re-run it any time to wipe the demo user's data and restore a clean state. It needs Admin credentials (the `FIREBASE_*` vars above). The demo user is blocked server-side from sending real emails or family invitations.

Run the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server (Turbopack) on port 3000 |
| `npm run build` | Production build — the real gate for catching broken imports |
| `npm run start` | Serve the production build |
| `npm test` | Run the Vitest suite inside the Firebase emulator |
| `npm run test:rules` | Test `firestore.rules` against the production ruleset |

There's also a small Express proxy in `server.js` (port 5001) for Spoonacular ingredient autocomplete — run it manually with `node server.js` if you need that feature locally.

## Project layout

```
app/             Next.js App Router — routes, pages, API routes (app/api), and Firebase logic
components/      Global, reusable UI atoms (RecipeCard, RecipeRating, …)
app/components/  Feature-area components (recipeBrowser, recipeFolders, recipeForm)
app/hooks/       React Query hooks and shared logic
app/lib/         Server-side helpers (auth, family access, safe URL fetch, email)
firestore.rules  Production Firestore security rules
```

Backend is Firebase — no SQL. The source of truth for the Firestore data model is `app/auth/useRecipeApi.js`. A detailed architecture map lives in **[CLAUDE.md](CLAUDE.md)**.

## Deployment

Deployed on **Netlify**. Set the same environment variables in your Netlify site settings, and make sure `firestore.rules` is deployed to Firebase (`firebase deploy`) so production runs the real security rules rather than the console defaults.

## License

© 2026 Abigayle. All rights reserved. This project is proprietary — see [LICENSE](LICENSE). It's shared for reference only and may not be used, copied, or distributed without permission.
