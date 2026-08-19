import { BASE_URL } from './env';
import { wipeEmulators } from './emulator';

// Next compiles each route on first request. Under parallel workers that cost
// lands mid-test and blocks the main thread, which reads as a hung click —
// /addRecipe is the worst offender because it pulls in tesseract.js. Warm them
// once up front instead.
const ROUTES = [
  '/',
  '/browse',
  '/login',
  '/signup',
  '/createAccount',
  '/forgotPassword',
  '/newPassword',
  '/demo',
  '/savedRecipes',
  '/mealPlanner',
  '/myGroceryLists',
  '/addGroceryList',
  '/myFamily',
  '/addRecipe',
  '/acceptInvitation',
];

async function warmUp() {
  await Promise.all(
    ROUTES.map((route) =>
      fetch(`${BASE_URL}${route}`).catch(() => {
        /* a route that errors while signed out still got compiled */
      })
    )
  );
}

// One wipe for the whole run. Tests never wipe mid-run: each gets its own user
// and all app data is userId/familyId-scoped, so parallel workers can't collide.
export default async function globalSetup() {
  await wipeEmulators();
  await warmUp();
}
