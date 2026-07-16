// Pure parsers for the time/servings fields of a schema.org Recipe (JSON-LD).
// Kept free of Next/Firebase imports so they can be unit-tested directly. Input
// comes from an external page, so every function fails safe to null on anything
// malformed, out-of-range, or unexpected rather than trusting the value.

// Beyond these a value is treated as junk from a broken page, not a real recipe,
// and dropped so the user fills the field in themselves.
const MAX_MINUTES = 60 * 24 * 30; // 30 days
const MAX_SERVINGS = 1000;

const boundedMinutes = (n: number): number | null =>
  n > 0 && n <= MAX_MINUTES ? n : null;

const boundedServings = (n: number): number | null =>
  n > 0 && n <= MAX_SERVINGS ? Math.floor(n) : null;

// An ISO 8601 duration ("PT1H30M", "PT0.5H") to whole minutes. Weeks/days are
// allowed but rare for a recipe; a decimal on any component is accepted and the
// total is rounded to the nearest minute. A bare integer string ("30") is read
// as minutes, since a few sites emit that instead of a proper duration.
export function parseIsoDurationToMinutes(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return boundedMinutes(Math.round(value));
  }

  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return null;

  const num = '(\\d+(?:\\.\\d+)?)';
  const iso = raw.match(
    new RegExp(`^P(?:${num}W)?(?:${num}D)?(?:T(?:${num}H)?(?:${num}M)?(?:${num}S)?)?$`, 'i')
  );
  if (iso) {
    const [, weeks, days, hours, minutes, seconds] = iso;
    const total =
      (weeks ? Number(weeks) * 7 * 24 * 60 : 0) +
      (days ? Number(days) * 24 * 60 : 0) +
      (hours ? Number(hours) * 60 : 0) +
      (minutes ? Number(minutes) : 0) +
      (seconds ? Number(seconds) / 60 : 0);
    const rounded = Math.round(total);
    return rounded > 0 ? boundedMinutes(rounded) : null;
  }

  if (/^\d+$/.test(raw)) {
    return boundedMinutes(Number.parseInt(raw, 10));
  }

  return null;
}

// The recipe's total time in minutes: totalTime if given, otherwise prep + cook
// combined. Null when none is present.
export function resolveCookTimeMinutes(node: {
  totalTime?: unknown;
  prepTime?: unknown;
  cookTime?: unknown;
}): number | null {
  const total = parseIsoDurationToMinutes(node.totalTime);
  if (total) return total;

  const prep = parseIsoDurationToMinutes(node.prepTime) ?? 0;
  const cook = parseIsoDurationToMinutes(node.cookTime) ?? 0;
  return boundedMinutes(prep + cook);
}

function parseSingleYield(entry: unknown): number | null {
  if (typeof entry === 'number' && Number.isFinite(entry)) {
    return boundedServings(entry);
  }
  const match = (typeof entry === 'string' ? entry : '').match(/\d+/);
  return match ? boundedServings(Number.parseInt(match[0], 10)) : null;
}

// recipeYield can be a number, a string ("4", "Serves 4", "4-6 servings"), or an
// array of those. Takes the first entry that yields a usable count; a range
// resolves to its lower bound.
export function parseServingsFromYield(value: unknown): number | null {
  const entries = Array.isArray(value) ? value : [value];
  for (const entry of entries) {
    const parsed = parseSingleYield(entry);
    if (parsed !== null) return parsed;
  }
  return null;
}
