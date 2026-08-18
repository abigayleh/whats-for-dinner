// Hand-written Spoonacular fixtures. Kept as code rather than raw captures so
// the ids/titles the specs assert on are visible next to the shapes they feed.
// Only the fields app/types.ts Recipe + the detail page actually read are present.

export const SPOON_IDS = {
  pasta: '100001',
  curry: '100002',
  salad: '100003',
  tacos: '100004',
} as const;

type SpoonSummary = {
  id: string;
  title: string;
  image: string;
  spoonacularScore: number;
  readyInMinutes: number;
};

const image = (id: string) => `https://img.spoonacular.test/${id}.jpg`;

export const SUMMARIES: Record<string, SpoonSummary> = {
  [SPOON_IDS.pasta]: {
    id: SPOON_IDS.pasta,
    title: 'Lemon Garlic Pasta',
    image: image(SPOON_IDS.pasta),
    spoonacularScore: 92,
    readyInMinutes: 25,
  },
  [SPOON_IDS.curry]: {
    id: SPOON_IDS.curry,
    title: 'Chickpea Coconut Curry',
    image: image(SPOON_IDS.curry),
    spoonacularScore: 88,
    readyInMinutes: 40,
  },
  [SPOON_IDS.salad]: {
    id: SPOON_IDS.salad,
    title: 'Charred Corn Salad',
    image: image(SPOON_IDS.salad),
    spoonacularScore: 75,
    readyInMinutes: 15,
  },
  [SPOON_IDS.tacos]: {
    id: SPOON_IDS.tacos,
    title: 'Crispy Black Bean Tacos',
    image: image(SPOON_IDS.tacos),
    spoonacularScore: 81,
    readyInMinutes: 30,
  },
};

/**
 * Filler so a page of results is 20, matching what Spoonacular returns. With only
 * a handful of cards the infinite-scroll anchor sits in the viewport from the
 * start and Browse re-fetches every 2s, churning the grid under the test.
 */
const FILLER: SpoonSummary[] = Array.from({ length: 16 }, (_, i) => {
  const id = String(100005 + i);
  return {
    id,
    title: `Filler Recipe ${i + 1}`,
    image: image(id),
    spoonacularScore: 50 + i,
    readyInMinutes: 10 + i,
  };
});

export const ALL_SUMMARIES = [...Object.values(SUMMARIES), ...FILLER];
export const PAGE_SIZE = ALL_SUMMARIES.length;

const ingredient = (name: string, amount: number, unit: string) => ({
  id: name.length * 100,
  name,
  original: `${amount} ${unit} ${name}`.trim(),
  amount,
  unit,
  measures: {
    us: { amount, unitShort: unit, unitLong: unit },
    metric: { amount, unitShort: unit, unitLong: unit },
  },
});

/** Full `/recipes/{id}/information` payload. */
export const DETAILS: Record<string, Record<string, unknown>> = {
  [SPOON_IDS.pasta]: {
    ...SUMMARIES[SPOON_IDS.pasta],
    servings: 4,
    sourceUrl: 'https://recipes.test/lemon-garlic-pasta',
    summary: 'A bright weeknight pasta.',
    instructions: '<ol><li>Boil the pasta.</li><li>Toast the garlic.</li><li>Toss and serve.</li></ol>',
    analyzedInstructions: [
      {
        name: '',
        steps: [
          { number: 1, step: 'Boil the pasta.' },
          { number: 2, step: 'Toast the garlic.' },
          { number: 3, step: 'Toss and serve.' },
        ],
      },
    ],
    extendedIngredients: [
      ingredient('spaghetti', 12, 'ounces'),
      ingredient('garlic', 4, 'cloves'),
      ingredient('lemon', 1, ''),
      ingredient('olive oil', 3, 'tablespoons'),
    ],
  },
  [SPOON_IDS.curry]: {
    ...SUMMARIES[SPOON_IDS.curry],
    servings: 6,
    sourceUrl: 'https://recipes.test/chickpea-coconut-curry',
    summary: 'A pantry curry.',
    instructions: '<ol><li>Fry the aromatics.</li><li>Simmer with coconut milk.</li></ol>',
    analyzedInstructions: [
      {
        name: '',
        steps: [
          { number: 1, step: 'Fry the aromatics.' },
          { number: 2, step: 'Simmer with coconut milk.' },
        ],
      },
    ],
    extendedIngredients: [
      ingredient('chickpeas', 2, 'cans'),
      ingredient('coconut milk', 1, 'can'),
      ingredient('curry powder', 2, 'tablespoons'),
    ],
  },
  [SPOON_IDS.salad]: {
    ...SUMMARIES[SPOON_IDS.salad],
    servings: 4,
    sourceUrl: 'https://recipes.test/charred-corn-salad',
    summary: 'Summer on a plate.',
    instructions: '<ol><li>Char the corn.</li><li>Dress and toss.</li></ol>',
    analyzedInstructions: [
      { name: '', steps: [{ number: 1, step: 'Char the corn.' }, { number: 2, step: 'Dress and toss.' }] },
    ],
    extendedIngredients: [ingredient('corn', 4, 'ears'), ingredient('lime', 2, '')],
  },
  [SPOON_IDS.tacos]: {
    ...SUMMARIES[SPOON_IDS.tacos],
    servings: 3,
    sourceUrl: 'https://recipes.test/crispy-black-bean-tacos',
    summary: 'Ten minute tacos.',
    instructions: '<ol><li>Mash the beans.</li><li>Crisp the tortillas.</li></ol>',
    analyzedInstructions: [
      { name: '', steps: [{ number: 1, step: 'Mash the beans.' }, { number: 2, step: 'Crisp the tortillas.' }] },
    ],
    extendedIngredients: [ingredient('black beans', 2, 'cans'), ingredient('tortillas', 6, '')],
  },
};

/** `/food/ingredients/autocomplete` — used by the Browse filter modal. */
export const AUTOCOMPLETE = [
  { name: 'chicken breast', image: 'chicken-breast.png' },
  { name: 'chicken thighs', image: 'chicken-thighs.png' },
  { name: 'chickpeas', image: 'chickpeas.png' },
  { name: 'chicory', image: 'chicory.png' },
];
