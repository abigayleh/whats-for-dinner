// Creates (if needed) and re-seeds the shared demo account with a curated set of
// data. Idempotent: it wipes the demo user's existing docs first, so re-running
// resets the account to a clean state.
//
// Run:  node --env-file=.env.local scripts/seedDemo.mjs
// Needs Admin credentials — either FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL /
// FIREBASE_PRIVATE_KEY in the env file, or a serviceAccountKey.json at the repo root.

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DEMO_EMAIL = (process.env.NEXT_PUBLIC_DEMO_EMAIL || 'demo@forkyeah.app').trim().toLowerCase();
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD || 'demo-forkyeah-2026';
const DEMO_NAME = 'Demo Cook';

// --- Admin init (mirrors app/lib/firebaseAdmin.ts) ---------------------------
function resolveCredentials() {
  const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    ? resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
    : resolve(process.cwd(), 'serviceAccountKey.json');
  let file = null;
  if (existsSync(path)) {
    try {
      file = JSON.parse(readFileSync(path, 'utf-8'));
    } catch (error) {
      console.error('Could not read service account file:', error.message);
    }
  }
  const projectId = process.env.FIREBASE_PROJECT_ID || file?.project_id;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || file?.client_email;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || file?.private_key)?.replace(/\\n/g, '\n');
  return { projectId, clientEmail, privateKey };
}

const { projectId, clientEmail, privateKey } = resolveCredentials();
if (!projectId || !clientEmail || !privateKey) {
  console.error(
    '\nMissing Admin credentials. Set FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / ' +
      'FIREBASE_PRIVATE_KEY (or add serviceAccountKey.json), then re-run with:\n' +
      '  node --env-file=.env.local scripts/seedDemo.mjs\n'
  );
  process.exit(1);
}

const app = getApps().length
  ? getApps()[0]
  : initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const auth = getAuth(app);
const db = getFirestore(app);

// --- Helpers -----------------------------------------------------------------
async function ensureDemoUser() {
  try {
    const existing = await auth.getUserByEmail(DEMO_EMAIL);
    await auth.updateUser(existing.uid, { password: DEMO_PASSWORD, displayName: DEMO_NAME });
    return existing.uid;
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    const created = await auth.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      displayName: DEMO_NAME,
      emailVerified: true,
    });
    return created.uid;
  }
}

// Delete every doc a collection holds for this user, so a re-run starts clean.
async function wipeOwned(collection, uid, field = 'userId') {
  const snap = await db.collection(collection).where(field, '==', uid).get();
  await Promise.all(snap.docs.map((doc) => doc.ref.delete()));
  return snap.size;
}

const isoDay = (offsetFromWeekStart) => {
  // The meal planner shows the current Sunday-based week; place meals inside it.
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay() + offsetFromWeekStart);
  return weekStart.toISOString().slice(0, 10);
};

// --- Curated demo data -------------------------------------------------------
// Unsplash (free licence), cropped to a landscape ratio so the cards line up.
const photo = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&h=560&q=70`;

const RECIPES = [
  {
    recipeId: 'demo-pancakes',
    name: 'Fluffy Buttermilk Pancakes',
    servings: 4,
    cookTime: 25,
    imageUrl: photo('photo-1528207776546-365bb710ee93'),
    ingredients: [
      { name: 'all-purpose flour', quantity: 2, measurement: 'cups' },
      { name: 'buttermilk', quantity: 2, measurement: 'cups' },
      { name: 'eggs', quantity: 2, measurement: '' },
      { name: 'baking powder', quantity: 2, measurement: 'tsp' },
      { name: 'sugar', quantity: 2, measurement: 'tbsp' },
      { name: 'butter, melted', quantity: 3, measurement: 'tbsp' },
    ],
    steps: [
      { text: 'Whisk the flour, baking powder, sugar and a pinch of salt together.' },
      { text: 'In another bowl beat the eggs, buttermilk and melted butter.' },
      { text: 'Fold wet into dry until just combined — lumps are fine.' },
      { text: 'Cook 1/4-cup portions on a medium griddle until bubbles form, then flip.' },
    ],
  },
  {
    recipeId: 'demo-tacos',
    name: 'Weeknight Chicken Tacos',
    servings: 4,
    cookTime: 30,
    imageUrl: photo('photo-1629793980446-192d630f0dbe'),
    ingredients: [
      { name: 'chicken thighs', quantity: 1.5, measurement: 'lb' },
      { name: 'taco seasoning', quantity: 2, measurement: 'tbsp' },
      { name: 'corn tortillas', quantity: 8, measurement: '' },
      { name: 'red onion', quantity: 0.5, measurement: '' },
      { name: 'cilantro', quantity: 0.5, measurement: 'cup' },
      { name: 'lime', quantity: 1, measurement: '' },
    ],
    steps: [
      { text: 'Toss the chicken with the seasoning and a splash of oil.' },
      { text: 'Sear over medium-high until cooked through, about 8 minutes; rest, then chop.' },
      { text: 'Warm the tortillas. Top with chicken, onion, cilantro and a squeeze of lime.' },
    ],
  },
  {
    recipeId: 'demo-soup',
    name: 'Cozy Tomato Basil Soup',
    servings: 6,
    cookTime: 40,
    imageUrl: photo('photo-1547592166-23ac45744acd'),
    ingredients: [
      { name: 'canned whole tomatoes', quantity: 28, measurement: 'oz' },
      { name: 'yellow onion', quantity: 1, measurement: '' },
      { name: 'garlic', quantity: 3, measurement: 'cloves' },
      { name: 'vegetable stock', quantity: 3, measurement: 'cups' },
      { name: 'heavy cream', quantity: 0.5, measurement: 'cup' },
      { name: 'fresh basil', quantity: 0.5, measurement: 'cup' },
    ],
    steps: [
      { text: 'Soften the onion and garlic in butter until translucent.' },
      { text: 'Add the tomatoes and stock; simmer 20 minutes.' },
      { text: 'Blend smooth, stir in the cream and torn basil, and season to taste.' },
    ],
  },
  {
    recipeId: 'demo-cookies',
    name: 'Brown Butter Chocolate Chip Cookies',
    servings: 24,
    cookTime: 45,
    imageUrl: photo('photo-1499636136210-6f4ee915583e'),
    ingredients: [
      { name: 'all-purpose flour', quantity: 2.25, measurement: 'cups' },
      { name: 'butter', quantity: 1, measurement: 'cup' },
      { name: 'brown sugar', quantity: 1, measurement: 'cup' },
      { name: 'granulated sugar', quantity: 0.5, measurement: 'cup' },
      { name: 'eggs', quantity: 2, measurement: '' },
      { name: 'dark chocolate chips', quantity: 2, measurement: 'cups' },
    ],
    steps: [
      { text: 'Brown the butter until nutty and amber; cool slightly.' },
      { text: 'Beat in both sugars, then the eggs and vanilla.' },
      { text: 'Mix in the flour and baking soda, then the chocolate chips.' },
      { text: 'Chill 30 minutes, scoop, and bake at 375°F for 11–12 minutes.' },
    ],
  },
];

// Two curated folders referencing the custom recipes above.
const FOLDERS = [
  { name: 'Weeknight Dinners', recipeIds: ['demo-tacos', 'demo-soup'] },
  { name: 'Sweet Treats', recipeIds: ['demo-cookies', 'demo-pancakes'] },
];

// A couple of real Spoonacular ids so Browse-style favorites look populated. If
// the API can't resolve one it simply won't render — the custom recipes carry the demo.
const SPOONACULAR_FAVORITES = ['716429', '715538'];

const GROCERY_LISTS = [
  {
    name: 'This Week',
    items: [
      { name: 'Buttermilk (2 cups)', checked: false, category: 'Dairy & Eggs' },
      { name: 'Chicken thighs (1.5 lb)', checked: false, category: 'Meat & Seafood' },
      { name: 'Corn tortillas (8)', checked: true, category: 'Bakery' },
      { name: 'Fresh basil (0.5 cup)', checked: false, category: 'Produce' },
      { name: 'Dark chocolate chips (2 cups)', checked: false, category: 'Baking' },
    ],
  },
  {
    name: 'Pantry Restock',
    items: [
      { name: 'All-purpose flour (5 lb)', checked: false },
      { name: 'Olive oil', checked: false },
      { name: 'Canned tomatoes (2)', checked: true },
    ],
  },
];

const QUICK_ADD_ITEMS = [
  { name: 'Milk (1 gallon)', category: 'Dairy & Eggs' },
  { name: 'Eggs (1 dozen)', category: 'Dairy & Eggs' },
  { name: 'Bananas', category: 'Produce' },
  { name: 'Coffee', category: 'Beverages' },
];

// --- Seed --------------------------------------------------------------------
async function seed() {
  const uid = await ensureDemoUser();
  console.log(`Demo user: ${DEMO_EMAIL}  (uid: ${uid})`);

  const familyId = uid; // Demo owns its own family.

  const cleared = await Promise.all([
    wipeOwned('recipes', uid),
    wipeOwned('folders', uid),
    wipeOwned('userRecipes', uid),
    wipeOwned('groceryLists', uid),
    wipeOwned('mealPlans', uid),
  ]);
  console.log(`Cleared existing docs: ${cleared.join('/')} (recipes/folders/userRecipes/lists/mealPlans)`);

  const batch = db.batch();

  // users + families (own family)
  batch.set(db.collection('users').doc(uid), {
    userId: uid,
    name: DEMO_NAME,
    email: DEMO_EMAIL,
    signupEmail: DEMO_EMAIL,
    permission: 'ADMIN',
    familyId,
  });
  batch.set(db.collection('families').doc(familyId), { familyId, users: [uid] });

  // recipes  (id = `${uid}_${recipeId}`)
  for (const [index, recipe] of RECIPES.entries()) {
    batch.set(db.collection('recipes').doc(`${uid}_${recipe.recipeId}`), {
      ...recipe,
      userId: uid,
      order: index,
    });
  }

  // folders  (auto-id; recipe refs are custom recipes → isMyRecipe: true)
  for (const [index, folder] of FOLDERS.entries()) {
    batch.set(db.collection('folders').doc(), {
      name: folder.name,
      userId: uid,
      order: index,
      recipes: folder.recipeIds.map((recipeId) => ({ recipeId, isMyRecipe: true })),
    });
  }

  // userRecipes  (favorites / want-to-try; id = `${uid}_my_${recipeId}` for custom)
  const favoriteCustom = ['demo-pancakes', 'demo-cookies'];
  const wantToTryCustom = ['demo-soup'];
  let favOrder = 0;
  let wttOrder = 0;
  for (const recipeId of favoriteCustom) {
    batch.set(db.collection('userRecipes').doc(`${uid}_my_${recipeId}`), {
      userId: uid,
      recipeId,
      isMyRecipe: true,
      favorite: true,
      wantToTry: false,
      rating: recipeId === 'demo-cookies' ? 5 : 4,
      notes: null,
      favoriteOrder: favOrder++,
      wantToTryOrder: null,
    });
  }
  for (const recipeId of wantToTryCustom) {
    batch.set(db.collection('userRecipes').doc(`${uid}_my_${recipeId}`), {
      userId: uid,
      recipeId,
      isMyRecipe: true,
      favorite: false,
      wantToTry: true,
      rating: null,
      notes: null,
      favoriteOrder: null,
      wantToTryOrder: wttOrder++,
    });
  }
  for (const recipeId of SPOONACULAR_FAVORITES) {
    batch.set(db.collection('userRecipes').doc(`${uid}_${recipeId}`), {
      userId: uid,
      recipeId,
      isMyRecipe: false,
      favorite: true,
      wantToTry: false,
      rating: null,
      notes: null,
      favoriteOrder: favOrder++,
      wantToTryOrder: null,
    });
  }

  // groceryLists  (auto-id)
  for (const [index, list] of GROCERY_LISTS.entries()) {
    batch.set(db.collection('groceryLists').doc(), {
      userId: uid,
      name: list.name,
      items: list.items,
      order: index,
      createdAt: FieldValue.serverTimestamp(),
    });
  }

  // mealPlans  (auto-id; dates inside the current visible week)
  const MEALS = [
    { recipeId: 'demo-pancakes', day: 0, type: 'breakfast', servings: 4 },
    { recipeId: 'demo-tacos', day: 1, type: 'dinner', servings: 4 },
    { recipeId: 'demo-soup', day: 2, type: 'lunch', servings: 6 },
    { recipeId: 'demo-tacos', day: 4, type: 'dinner', servings: 4 },
  ];
  for (const meal of MEALS) {
    batch.set(db.collection('mealPlans').doc(), {
      userId: uid,
      recipeId: meal.recipeId,
      isMyRecipe: true,
      servings: meal.servings,
      date: isoDay(meal.day),
      type: meal.type,
      createdAt: FieldValue.serverTimestamp(),
    });
  }

  // quickAddItems  (one doc per family; id = familyId)
  batch.set(db.collection('quickAddItems').doc(familyId), {
    familyId,
    items: QUICK_ADD_ITEMS,
    updatedBy: uid,
  });

  await batch.commit();

  console.log(
    `Seeded: ${RECIPES.length} recipes, ${FOLDERS.length} folders, ` +
      `${favoriteCustom.length + wantToTryCustom.length + SPOONACULAR_FAVORITES.length} saved recipes, ` +
      `${GROCERY_LISTS.length} grocery lists, ${MEALS.length} meals, ${QUICK_ADD_ITEMS.length} quick-add items.`
  );
  console.log('Done. Share the /demo link to auto-login.');
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
