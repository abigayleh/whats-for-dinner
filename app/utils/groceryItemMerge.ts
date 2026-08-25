import { canonicalizeUnit, extractLeadingQuantity, parseIngredientLine } from './parseIngredientLine';
import { formatQuantityAsFraction } from './parseQuantity';

export interface GroceryItem {
  name: string;
  checked: boolean;
  category?: string;
}

export interface MergeableIngredient {
  name: string;
  quantity: number | null;
  unit: string;
}

interface ParsedGroceryLine {
  quantity: number;
  measurement: string;
  name: string;
}

// Only for plurals singularizeWord gets wrong ("loaves" -> "loave").
const UNIT_SINGULARS: Record<string, string> = {
  cups: 'cup',
  tablespoons: 'tablespoon',
  teaspoons: 'teaspoon',
  grams: 'gram',
  liters: 'liter',
  lbs: 'lb',
  loaves: 'loaf',
};

function singularizeWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (/(?:ch|sh|s|x|z)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export const normalizeIngredientName = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, ' ').split(' ').map(singularizeWord).join(' ');

const normalizeName = normalizeIngredientName;

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ');

// Grocery items always read capitalized, whether they came from a recipe or were
// typed by hand. Skips leading whitespace so a half-typed " milk" still capitalizes.
export const capitalizeItemName = (name: string) => {
  const start = name.search(/\S/);
  if (start < 0) return name;
  return name.slice(0, start) + name.charAt(start).toUpperCase() + name.slice(start + 1);
};

const singularizeUnit = (measurement: string) => UNIT_SINGULARS[measurement] || singularizeWord(measurement);

// Units are stored canonically plural, but "1/2 cups" doesn't read like a recipe —
// anything up to a single unit displays singular.
const displayUnit = (measurement: string, quantity: number) =>
  quantity > 1 ? measurement : singularizeUnit(measurement);

function formatGroceryLine({ quantity, measurement, name }: ParsedGroceryLine): string {
  const label = capitalizeItemName(cleanName(name));
  const quantityText = formatQuantityAsFraction(quantity, measurement);
  if (measurement === 'whole') return `${label} (${quantityText})`;
  return `${label} (${quantityText} ${displayUnit(measurement, quantity)})`;
}

export function ingredientToLine(ingredient: MergeableIngredient): string {
  const name = cleanName(ingredient.name);
  if (!name) return '';

  const { quantity } = ingredient;
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) return capitalizeItemName(name);

  return formatGroceryLine({ quantity, measurement: canonicalizeUnit(ingredient.unit), name });
}

// Grocery lines read "Flour (2 cups)", but lists also hold hand-typed and older
// "2 cups flour" text, so both shapes have to parse or repeat adds never merge.
function parseLine(line: string): ParsedGroceryLine | null {
  const parenthetical = line.trim().match(/^(.+?)\s*\(([^()]+)\)$/);
  if (parenthetical) {
    const [, name, amount] = parenthetical;
    const extracted = extractLeadingQuantity(amount.trim());
    if (extracted) {
      return {
        quantity: extracted.quantity,
        measurement: canonicalizeUnit(extracted.rest),
        name: name.trim(),
      };
    }
  }

  const result = parseIngredientLine(line);
  return 'data' in result ? result.data : null;
}

// Strips the quantity so callers see the bare food ("Flour (2 cups)" -> "Flour").
export function extractItemName(line: string): string {
  const parsed = parseLine(line);
  return cleanName(parsed?.name ?? line);
}

// Inverse of ingredientToLine, for text the user has edited by hand. Text with no
// readable quantity still adds — as a bare name, like a hand-typed item would.
export function lineToIngredient(line: string): MergeableIngredient | null {
  const cleaned = cleanName(line);
  if (!cleaned) return null;

  const parsed = parseLine(cleaned);
  if (!parsed) return { name: cleaned, quantity: null, unit: '' };

  return { name: parsed.name, quantity: parsed.quantity, unit: parsed.measurement };
}

function itemKey(line: string): string {
  const parsed = parseLine(line);
  if (!parsed) return `text:${line.trim().toLowerCase()}`;
  // Singularized so a unit missing from UNIT_ALIASES still groups both spellings
  // rather than silently producing a second row.
  return `${normalizeName(parsed.name)}:${singularizeUnit(parsed.measurement)}`;
}

export function mergeIngredientsIntoItems(
  existingItems: GroceryItem[],
  ingredients: MergeableIngredient[]
): GroceryItem[] {
  const merged = existingItems.map((item) => ({ ...item }));
  const indexByKey = new Map<string, number>();
  merged.forEach((item, index) => {
    const key = itemKey(item.name);
    if (!indexByKey.has(key)) indexByKey.set(key, index);
  });

  ingredients.forEach((ingredient) => {
    const line = ingredientToLine(ingredient);
    if (!line) return;

    const key = itemKey(line);
    const existingIndex = indexByKey.get(key);

    if (existingIndex === undefined) {
      indexByKey.set(key, merged.length);
      merged.push({ name: line, checked: false });
      return;
    }

    const current = parseLine(merged[existingIndex].name);
    const incoming = parseLine(line);
    if (!current || !incoming) return;

    merged[existingIndex] = {
      ...merged[existingIndex],
      name: formatGroceryLine({
        quantity: current.quantity + incoming.quantity,
        measurement: current.measurement,
        name: current.name,
      }),
      checked: false,
    };
  });

  return merged;
}
