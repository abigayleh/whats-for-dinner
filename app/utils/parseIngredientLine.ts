import { formatQuantityAsFraction } from './parseQuantity';

// Canonical form is plural. A word only counts as a unit if it is listed here —
// otherwise "2 eggs" would read "eggs" as the unit and leave the name empty — so
// a unit missing from this list parses as part of the name ("Cloves garlic") and
// never merges with the same ingredient measured another way.
const UNIT_ALIASES: Record<string, string> = {
  cup: 'cups',
  cups: 'cups',
  tablespoon: 'tablespoons',
  tablespoons: 'tablespoons',
  tbsp: 'tablespoons',
  tbsps: 'tablespoons',
  tbs: 'tablespoons',
  teaspoon: 'teaspoons',
  teaspoons: 'teaspoons',
  tsp: 'teaspoons',
  tsps: 'teaspoons',
  gram: 'grams',
  grams: 'grams',
  g: 'grams',
  kg: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  mg: 'mg',
  milligram: 'mg',
  milligrams: 'mg',
  ml: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  liter: 'liters',
  liters: 'liters',
  l: 'liters',
  pint: 'pints',
  pints: 'pints',
  quart: 'quarts',
  quarts: 'quarts',
  gallon: 'gallons',
  gallons: 'gallons',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lbs',
  lbs: 'lbs',
  pound: 'lbs',
  pounds: 'lbs',
  clove: 'cloves',
  cloves: 'cloves',
  slice: 'slices',
  slices: 'slices',
  can: 'cans',
  cans: 'cans',
  package: 'packages',
  packages: 'packages',
  pkg: 'packages',
  stick: 'sticks',
  sticks: 'sticks',
  piece: 'pieces',
  pieces: 'pieces',
  sprig: 'sprigs',
  sprigs: 'sprigs',
  stalk: 'stalks',
  stalks: 'stalks',
  bunch: 'bunches',
  bunches: 'bunches',
  ear: 'ears',
  ears: 'ears',
  loaf: 'loaves',
  loaves: 'loaves',
  // "head" and "leaf" are deliberately absent: they begin real ingredient names
  // ("head cheese", "leaf lettuce"), and a unit always wins here, so listing them
  // would silently rewrite those names on the next save.
  pinch: 'pinches',
  pinches: 'pinches',
  dash: 'dashes',
  dashes: 'dashes',
  whole: 'whole',
};

export function canonicalizeUnit(unit: string): string {
  const trimmed = (unit || '').trim().toLowerCase();
  if (!trimmed) return 'whole';
  return UNIT_ALIASES[trimmed] || trimmed;
}

export interface ParsedIngredientLine {
  quantity: number;
  measurement: string;
  name: string;
}

export interface IngredientLineError {
  field: 'quantity' | 'name';
  message: string;
}

// Pulls a leading quantity (mixed number, fraction, or decimal) off the start of a
// string. Returns null if the string doesn't start with a recognizable quantity.
export function extractLeadingQuantity(text: string): { quantity: number; rest: string } | null {
  const mixedMatch = text.match(/^(\d+)\s+(\d+)\/(\d+)\s*(.*)$/);
  if (mixedMatch) {
    const [, whole, numerator, denominator, rest] = mixedMatch;
    const den = Number(denominator);
    if (!den) return null;
    return { quantity: Number(whole) + Number(numerator) / den, rest };
  }

  const fractionMatch = text.match(/^(\d+)\/(\d+)\s*(.*)$/);
  if (fractionMatch) {
    const [, numerator, denominator, rest] = fractionMatch;
    const den = Number(denominator);
    if (!den) return null;
    return { quantity: Number(numerator) / den, rest };
  }

  const decimalMatch = text.match(/^(\d*\.?\d+)\s*(.*)$/);
  if (decimalMatch) {
    const [, quantityText, rest] = decimalMatch;
    const quantity = Number(quantityText);
    if (!Number.isFinite(quantity)) return null;
    return { quantity, rest };
  }

  return null;
}

// Parses a single free-text ingredient line (e.g. "1/2 cup flour", "2 eggs") into
// structured data. Only called at save time — never validates while the user is typing.
export function parseIngredientLine(
  rawLine: string
): { data: ParsedIngredientLine } | { error: IngredientLineError } {
  const trimmed = rawLine.trim();

  const extracted = extractLeadingQuantity(trimmed);
  if (!extracted) {
    return { error: { field: 'quantity', message: 'Enter a valid quantity' } };
  }

  const { quantity, rest } = extracted;
  const restTrimmed = rest.trim();
  const firstWordMatch = restTrimmed.match(/^(\S+)\s*(.*)$/);

  let measurement = 'whole';
  let name = restTrimmed;

  if (firstWordMatch) {
    const [, firstWord, remainder] = firstWordMatch;
    const canonicalUnit = UNIT_ALIASES[firstWord.toLowerCase()];
    if (canonicalUnit) {
      measurement = canonicalUnit;
      // "2 cloves of garlic" is the ingredient garlic, not one called "of garlic".
      name = remainder.trim().replace(/^of\s+/i, '');
    }
  }

  if (!name) {
    return { error: { field: 'name', message: 'Enter an ingredient name' } };
  }

  return { data: { quantity, measurement, name } };
}

// Reverses parseIngredientLine — formats structured ingredient data back into one
// display line for editing (e.g. {quantity: 0.5, measurement: 'cups', name: 'flour'} -> "1/2 cups flour").
export function formatIngredientLine(ingredient: { quantity: number; measurement: string; name: string }): string {
  const quantityText = formatQuantityAsFraction(ingredient.quantity, ingredient.measurement);
  if (ingredient.measurement === 'whole') {
    return `${quantityText} ${ingredient.name}`.trim();
  }
  return `${quantityText} ${ingredient.measurement} ${ingredient.name}`.trim();
}
