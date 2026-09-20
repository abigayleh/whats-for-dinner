import { NextResponse } from 'next/server';

import { requireUser, unauthorized } from '../../lib/requireUser';
import { resolveImageUrl } from '../../lib/resolveImageUrl';
import { BlockedUrlError, fetchPublicText } from '../../lib/safeUrl';
import { parseServingsFromYield, resolveCookTimeMinutes } from '../../utils/parseRecipeMeta';

export const runtime = 'nodejs';

type ParsedIngredient = {
  name: string;
  quantity: number;
  unit: string;
};

type ImportedIngredientSection = {
  title: string;
  startIndex: number;
};

type ImportedStep = {
  text: string;
  imageUrl?: string;
  isHeader?: boolean;
};

type RecipeImportResult = {
  title: string;
  imageUrl: string;
  ingredients: ParsedIngredient[];
  ingredientSections: ImportedIngredientSection[];
  steps: ImportedStep[];
  // Only the JSON-LD path can supply these reliably; other paths omit them.
  cookTime?: number | null;
  servings?: number | null;
};

const DEFAULT_UNIT = 'whole';
const INGREDIENTS_HEADING = /^(ingredients?|what\s+you\s+need)\b/i;
const INSTRUCTIONS_HEADING = /^(instructions?|directions?|method|steps?|preparation|how\s+to\s+make)\b/i;
const STOP_SECTION_HEADING = /^(notes?|nutrition|tips?|servings?|yield|faq|storage)\b/i;
const INGREDIENT_UNIT_PATTERN = /\b(cups?|tbsp|tablespoons?|tsp|teaspoons?|grams?|kg|ml|liters?|oz|ounces?|lbs?|pounds?|pinch|cloves?|whole)\b/i;
const INSTRUCTION_VERB_PATTERN = /\b(preheat|mix|stir|bake|cook|heat|whisk|add|combine|simmer|boil|saute|chop|slice|serve|pour|blend|knead|marinate|roast|broil|fry)\b/i;
const UNIT_ALIASES: Record<string, string> = {
  cup: 'cups',
  cups: 'cups',
  c: 'cups',
  tbsp: 'tablespoons',
  tablespoon: 'tablespoons',
  tablespoons: 'tablespoons',
  tb: 'tablespoons',
  tsp: 'teaspoons',
  teaspoon: 'teaspoons',
  teaspoons: 'teaspoons',
  g: 'grams',
  gram: 'grams',
  grams: 'grams',
  kg: 'kg',
  ml: 'ml',
  l: 'liters',
  liter: 'liters',
  liters: 'liters',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lbs',
  lbs: 'lbs',
  pound: 'lbs',
  pounds: 'lbs',
  pinch: 'pinch',
  clove: 'whole',
  cloves: 'whole',
  whole: 'whole',
};

function normalizeUnit(rawUnit: string): string {
  const unit = rawUnit
    .toLowerCase()
    .replace(/[.,)]/g, '')
    .trim();
  return UNIT_ALIASES[unit] || DEFAULT_UNIT;
}

function asNonEmptyString(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function normalizeHeadingLine(line: string): string {
  return line
    .toLowerCase()
    .replace(/[10]/g, (char) => (char === '1' ? 'i' : 'o'))
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getHeadingType(line: string): 'ingredients' | 'instructions' | 'stop' | null {
  const normalized = normalizeHeadingLine(line);
  if (!normalized) return null;

  if (
    INGREDIENTS_HEADING.test(normalized) ||
    normalized.includes('ingredient') ||
    normalized.includes('what you need')
  ) {
    return 'ingredients';
  }

  if (
    INSTRUCTIONS_HEADING.test(normalized) ||
    normalized.includes('instruction') ||
    normalized.includes('direction') ||
    normalized.includes('method')
  ) {
    return 'instructions';
  }

  if (STOP_SECTION_HEADING.test(normalized)) {
    return 'stop';
  }

  return null;
}

function isLikelyIngredientLine(line: string): boolean {
  const normalized = line.trim();
  if (!normalized) return false;

  const quantityStart = /^(\d+([./-]\d+)?|\d+\s+\d+\/\d+|\d+\/\d+|one|two|three|four|five|half|quarter)\b/i.test(normalized);
  const hasUnit = INGREDIENT_UNIT_PATTERN.test(normalized);
  const shortEnough = normalized.length <= 90;
  const looksLikeSentence = /[.!?]$/.test(normalized) && normalized.length > 45;

  if (looksLikeSentence) return false;
  if (quantityStart && shortEnough) return true;
  if (hasUnit && shortEnough) return true;

  return false;
}

function isLikelyInstructionLine(line: string): boolean {
  const normalized = line.trim();
  if (!normalized) return false;
  if (isLikelyIngredientLine(normalized)) return false;

  if (INSTRUCTION_VERB_PATTERN.test(normalized)) return true;
  if (/^\d+[.)\-:]/.test(normalized)) return true;
  if (normalized.length > 40 && /[.!?]/.test(normalized)) return true;

  return false;
}

function parseFractionToken(token: string): number | null {
  const trimmed = token.trim();
  if (!trimmed) return null;

  if (/^\d+[-–]\d+$/.test(trimmed)) {
    const [startRaw, endRaw] = trimmed.split(/[-–]/);
    const start = Number(startRaw);
    const end = Number(endRaw);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return (start + end) / 2;
  }

  if (/^\d+\/\d+$/.test(trimmed)) {
    const [numRaw, denRaw] = trimmed.split('/');
    const num = Number(numRaw);
    const den = Number(denRaw);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    return num / den;
  }

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric)) return null;
  return numeric;
}

function parseQuantity(raw: string): number | null {
  const normalized = raw
    .replace(/\u00BD/g, '1/2')
    .replace(/\u00BC/g, '1/4')
    .replace(/\u00BE/g, '3/4')
    .replace(/[(),]/g, ' ')
    .trim();
  if (!normalized) return null;

  const parts = normalized.split(/\s+/).map((part) => parseFractionToken(part));
  if (parts.some((part) => part === null)) return null;

  const total = (parts as number[]).reduce((sum, value) => sum + value, 0);
  return Number.isFinite(total) ? total : null;
}

function parseIngredientLine(line: string): ParsedIngredient {
  const cleaned = line
    .replace(/^[-*\u2022]\s*/, '')
    .replace(/^\d+[.)]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return { name: '', quantity: 1, unit: DEFAULT_UNIT };
  }

  const parts = cleaned.split(' ');
  const firstToken = parts[0] || '';
  const secondToken = parts[1] || '';

  const firstQuantity = parseQuantity(firstToken);
  const secondQuantity = parseQuantity(`${firstToken} ${secondToken}`);

  if (secondQuantity !== null && parts.length >= 3) {
    const candidateUnit = normalizeUnit(parts[2] || DEFAULT_UNIT);
    const name = parts.slice(3).join(' ').trim() || parts.slice(2).join(' ').trim();
    return {
      name: (name || cleaned).replace(/^of\s+/i, '').trim(),
      quantity: secondQuantity,
      unit: candidateUnit,
    };
  }

  if (firstQuantity !== null && parts.length >= 2) {
    const candidateUnit = normalizeUnit(parts[1] || DEFAULT_UNIT);
    const name = parts.slice(2).join(' ').trim() || cleaned;
    return {
      name: (name || cleaned).replace(/^of\s+/i, '').trim(),
      quantity: firstQuantity,
      unit: candidateUnit,
    };
  }

  return {
    name: cleaned,
    quantity: 1,
    unit: DEFAULT_UNIT,
  };
}

function extractImageUrl(imageRaw: unknown): string {
  if (typeof imageRaw === 'string') return asNonEmptyString(imageRaw);
  if (Array.isArray(imageRaw)) return extractImageUrl(imageRaw[0]);
  if (imageRaw && typeof imageRaw === 'object') {
    return asNonEmptyString((imageRaw as Record<string, unknown>).url);
  }
  return '';
}

// Schema.org has no official ingredient-grouping field, so sites that show
// "For the Cake:" style headers bury them as plain, quantity-less lines
// inside the flat recipeIngredient array. Guard against false positives
// (e.g. "Salt to taste") by also requiring a colon, a "For the" prefix, or a
// very short line before treating something as a header instead of an ingredient.
function isLikelyIngredientHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  const cleaned = trimmed.replace(/:\s*$/, '').trim();
  if (!cleaned || cleaned.length > 40) return false;

  const hasQuantity = /^(\d+([./-]\d+)?|\d+\s+\d+\/\d+|\d+\/\d+|one|two|three|four|five|half|quarter)\b/i.test(cleaned);
  if (hasQuantity || INGREDIENT_UNIT_PATTERN.test(cleaned)) return false;

  const endsWithColon = /:\s*$/.test(trimmed);
  const startsWithForThe = /^for\s+the\b/i.test(cleaned);
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;

  return endsWithColon || startsWithForThe || wordCount <= 3;
}

function parseIngredientLinesWithSections(lines: string[]): {
  ingredients: ParsedIngredient[];
  sections: ImportedIngredientSection[];
} {
  const ingredients: ParsedIngredient[] = [];
  const sections: ImportedIngredientSection[] = [];

  lines.forEach((line) => {
    if (isLikelyIngredientHeaderLine(line)) {
      const title = line.replace(/:\s*$/, '').trim();
      if (title) sections.push({ title, startIndex: ingredients.length });
      return;
    }

    const parsed = parseIngredientLine(line);
    if (parsed.name) ingredients.push(parsed);
  });

  return { ingredients, sections };
}

// A HowToSection groups its own HowToStep children under a `name` — map that
// straight onto our own step-header model (isHeader) so multi-part recipes
// (Cake / Frosting) import the same way a user would build them manually.
function normalizeStepItem(item: unknown): ImportedStep[] {
  if (typeof item === 'string') {
    const text = item.trim();
    return text ? [{ text }] : [];
  }

  if (!item || typeof item !== 'object') return [];

  const obj = item as Record<string, unknown>;
  const type = obj['@type'];
  const isSection =
    (typeof type === 'string' && type.toLowerCase().includes('howtosection')) || Array.isArray(obj.itemListElement);

  if (isSection) {
    const sectionSteps: ImportedStep[] = [];
    const name = asNonEmptyString(obj.name);
    if (name) sectionSteps.push({ text: name, isHeader: true });

    if (Array.isArray(obj.itemListElement)) {
      obj.itemListElement.forEach((child) => {
        sectionSteps.push(...normalizeStepItem(child));
      });
    }

    return sectionSteps;
  }

  const text = asNonEmptyString(obj.text) || asNonEmptyString(obj.name);
  if (!text) return [];

  const imageUrl = extractImageUrl(obj.image);
  return imageUrl ? [{ text, imageUrl }] : [{ text }];
}

function normalizeInstructionsWithSections(raw: unknown): ImportedStep[] {
  if (Array.isArray(raw)) {
    const steps = raw.flatMap((item) => normalizeStepItem(item));
    if (steps.length > 0) return steps;
  }

  if (typeof raw === 'string') {
    return raw
      .split(/\n|\r|\d+\.|•/)
      .map((step) => step.trim())
      .filter(Boolean)
      .map((text) => ({ text }));
  }

  return [];
}

function splitInstructionLine(line: string): string[] {
  const normalized = line
    .replace(/\s+/g, ' ')
    .replace(/^step\s*\d+[:.)-]?\s*/i, '')
    .trim();

  if (!normalized) return [];

  const chunks = normalized
    .split(/(?<=[.!?])\s+|\s*;\s+|\s+\d+[.)]\s+/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 2);

  if (chunks.length > 1) {
    return chunks;
  }

  return [normalized];
}

function cleanHtmlToLines(html: string): string[] {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');

  const text = withoutScripts
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|tr|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\u00a0/g, ' ');

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function parseStepsFromChunk(lines: string[]): string[] {
  const steps: string[] = [];

  lines.forEach((line) => {
    const cleaned = line.replace(/^[-*\u2022]\s*/, '').trim();
    if (!cleaned) return;
    if (isLikelyIngredientLine(cleaned)) return;

    const numbered = cleaned.match(/^\d+[.)\-:]\s*(.+)$/);
    if (numbered?.[1]) {
      splitInstructionLine(numbered[1]).forEach((step) => steps.push(step));
      return;
    }

    if (cleaned.length <= 2) return;
    splitInstructionLine(cleaned).forEach((step) => steps.push(step));
  });

  const deduped = Array.from(new Set(steps));
  return deduped.filter(
    (step) =>
      !INGREDIENTS_HEADING.test(step) &&
      !INSTRUCTIONS_HEADING.test(step) &&
      !STOP_SECTION_HEADING.test(step)
  );
}

function findSectionRange(lines: string[], headingRegex: RegExp): [number, number] | null {
  const headingIndex = lines.findIndex((line) => {
    if (headingRegex === INGREDIENTS_HEADING) return getHeadingType(line) === 'ingredients';
    if (headingRegex === INSTRUCTIONS_HEADING) return getHeadingType(line) === 'instructions';
    return headingRegex.test(line);
  });
  if (headingIndex === -1) return null;

  let endIndex = lines.length;
  for (let i = headingIndex + 1; i < lines.length; i += 1) {
    const headingType = getHeadingType(lines[i]);
    if (headingType === 'ingredients' || headingType === 'instructions' || headingType === 'stop') {
      endIndex = i;
      break;
    }
  }

  return [headingIndex + 1, endIndex];
}

function titleFromLines(lines: string[]): string {
  const candidate = lines.find((line) => line.length >= 4 && line.length <= 90 && !INGREDIENTS_HEADING.test(line) && !INSTRUCTIONS_HEADING.test(line));
  return candidate || '';
}

function parseRecipeFromTextChunks(text: string, fallbackTitle = '', fallbackImageUrl = ''): RecipeImportResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const ingredientsRange = findSectionRange(lines, INGREDIENTS_HEADING);
  const instructionsRange = findSectionRange(lines, INSTRUCTIONS_HEADING);

  const ingredientLines = ingredientsRange
    ? lines.slice(ingredientsRange[0], ingredientsRange[1]).filter((line) => isLikelyIngredientLine(line))
    : lines.filter((line) => isLikelyIngredientLine(line)).slice(0, 30);

  const stepLines = instructionsRange
    ? lines.slice(instructionsRange[0], instructionsRange[1])
    : lines
        .slice(Math.max(0, (ingredientsRange?.[1] || 0)), Math.min(lines.length, (ingredientsRange?.[1] || 0) + 60))
        .filter((line) => isLikelyInstructionLine(line));

  const ingredients = ingredientLines
    .map(parseIngredientLine)
    .filter((item) => Boolean(item.name) && item.name.length > 1)
    .slice(0, 60);

  const steps = parseStepsFromChunk(stepLines)
    .slice(0, 40)
    .map((text) => ({ text }));

  return {
    title: fallbackTitle || titleFromLines(lines),
    imageUrl: fallbackImageUrl,
    ingredients,
    ingredientSections: [],
    steps,
  };
}

function flattenRecipeNodes(jsonLd: unknown): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [];

  const visit = (value: unknown) => {
    if (!value) return;

    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    if (typeof value !== 'object') return;

    const obj = value as Record<string, unknown>;
    nodes.push(obj);

    if (Array.isArray(obj['@graph'])) {
      obj['@graph'].forEach(visit);
    }
  };

  visit(jsonLd);
  return nodes;
}

function isRecipeType(typeValue: unknown): boolean {
  if (typeof typeValue === 'string') {
    return typeValue.toLowerCase().includes('recipe');
  }
  if (Array.isArray(typeValue)) {
    return typeValue.some((item) => typeof item === 'string' && item.toLowerCase().includes('recipe'));
  }
  return false;
}

function parseRecipeFromJsonLd(html: string): RecipeImportResult | null {
  const scriptMatches = Array.from(html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi));

  for (const match of scriptMatches) {
    const rawJson = asNonEmptyString(match[1]);
    if (!rawJson) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      continue;
    }

    const nodes = flattenRecipeNodes(parsed);
    const recipeNode = nodes.find((node) => isRecipeType(node['@type']));
    if (!recipeNode) continue;

    const title = asNonEmptyString(recipeNode.name);
    const imageUrl = extractImageUrl(recipeNode.image);

    const ingredientLines = Array.isArray(recipeNode.recipeIngredient)
      ? recipeNode.recipeIngredient.map((value) => asNonEmptyString(value)).filter(Boolean)
      : [];

    const steps = normalizeInstructionsWithSections(recipeNode.recipeInstructions);

    if (!title && ingredientLines.length === 0 && steps.length === 0) continue;

    const { ingredients, sections } = parseIngredientLinesWithSections(ingredientLines);

    return {
      title,
      imageUrl,
      ingredients,
      ingredientSections: sections,
      steps,
      cookTime: resolveCookTimeMinutes(recipeNode),
      servings: parseServingsFromYield(recipeNode.recipeYield),
    };
  }

  return null;
}

function extractMetaContent(html: string, property: string): string {
  const regex = new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["'][^>]*>`, 'i');
  const match = html.match(regex);
  return asNonEmptyString(match?.[1]);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeBundleString(value: string): string {
  return value
    .replace(/\\u([0-9a-fA-F]{4})/g, (_match, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

function parseRecipeFromSpaBundle(bundle: string, recipeName: string, baseUrl: URL): RecipeImportResult | null {
  if (!recipeName) return null;

  const normalizedTarget = recipeName.trim().toLowerCase();
  if (!normalizedTarget) return null;

  const recipeEntryPattern = /name:"((?:\\.|[^"\\])*)",title:"(?:\\.|[^"\\])*",image:"((?:\\.|[^"\\])*)",ingrediants:\[([\s\S]*?)\],steps:\[([\s\S]*?)\](?=,\{id:|\}\]|\]\}|$)/g;

  let match: RegExpExecArray | null;
  while ((match = recipeEntryPattern.exec(bundle)) !== null) {
    const rawName = match[1] || '';
    const rawImage = match[2] || '';
    const rawIngredients = match[3] || '';
    const rawSteps = match[4] || '';

    const decodedName = decodeBundleString(rawName).trim();
    if (!decodedName || decodedName.toLowerCase() !== normalizedTarget) {
      continue;
    }

    const ingredientPattern = /\{name:"((?:\\.|[^"\\])*)",quantity:"((?:\\.|[^"\\])*)"\}/g;
    const ingredients: ParsedIngredient[] = [];
    let ingredientMatch: RegExpExecArray | null;
    while ((ingredientMatch = ingredientPattern.exec(rawIngredients)) !== null) {
      const ingredientName = decodeBundleString(ingredientMatch[1] || '').trim();
      const quantityText = decodeBundleString(ingredientMatch[2] || '').trim();
      const line = [quantityText, ingredientName].filter(Boolean).join(' ').trim();
      if (!line) continue;
      const parsed = parseIngredientLine(line);
      if (parsed.name) ingredients.push(parsed);
    }

    const stepPattern = /"((?:\\.|[^"\\])*)"/g;
    const steps: string[] = [];
    let stepMatch: RegExpExecArray | null;
    while ((stepMatch = stepPattern.exec(rawSteps)) !== null) {
      const decodedStep = decodeBundleString(stepMatch[1] || '').trim();
      if (decodedStep) steps.push(decodedStep);
    }

    const decodedImage = decodeBundleString(rawImage).trim();
    const imageUrl = decodedImage
      ? /^https?:\/\//i.test(decodedImage)
        ? decodedImage
        : new URL(decodedImage.replace(/^\/+/, ''), `${baseUrl.origin}/`).toString()
      : '';

    return {
      title: decodedName,
      imageUrl,
      ingredients: ingredients.slice(0, 80),
      ingredientSections: [],
      steps: Array.from(new Set(steps))
        .slice(0, 60)
        .map((text) => ({ text })),
    };
  }

  return null;
}

async function importFromSpaAppShell(parsedUrl: URL, html: string): Promise<RecipeImportResult | null> {
  const recipeName = asNonEmptyString(parsedUrl.searchParams.get('recipe'));
  if (!recipeName) return null;

  const scriptMatch = html.match(/<script[^>]+src=["']([^"']*\/static\/js\/main\.[^"']+\.js)["'][^>]*>/i);
  const scriptSrc = asNonEmptyString(scriptMatch?.[1]);
  if (!scriptSrc) return null;

  let bundleUrl: URL;
  try {
    bundleUrl = new URL(scriptSrc, parsedUrl);
  } catch {
    return null;
  }

  // The script src comes out of fetched HTML, so this is a second attacker-
  // influenced url and needs the same guard as the page itself.
  let bundle: string;
  try {
    bundle = await fetchPublicText(bundleUrl.toString(), 'application/javascript,text/javascript,*/*');
  } catch {
    return null;
  }

  return parseRecipeFromSpaBundle(bundle, recipeName, parsedUrl);
}

function importFromExtractedText(ocrText: string, imageDataUrl = ''): RecipeImportResult {
  const parsed = parseRecipeFromTextChunks(ocrText, '', imageDataUrl);

  if (!parsed.title && parsed.ingredients.length === 0 && parsed.steps.length === 0) {
    throw new Error('Could not extract recipe details from image.');
  }

  return parsed;
}

async function importFromUrl(url: string): Promise<RecipeImportResult> {
  const result = await importRecipeFromPage(url);
  return { ...result, imageUrl: resolveImageUrl(result.imageUrl, url) };
}

async function importRecipeFromPage(url: string): Promise<RecipeImportResult> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new BlockedUrlError();
  }

  const html = await fetchPublicText(parsedUrl.toString(), 'text/html,application/xhtml+xml');
  const parsedFromSchema = parseRecipeFromJsonLd(html);
  if (parsedFromSchema) {
    return { ...parsedFromSchema, imageUrl: parsedFromSchema.imageUrl || extractMetaContent(html, 'og:image') };
  }

  const titleFromMeta = extractMetaContent(html, 'og:title') || asNonEmptyString(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]);
  const imageFromMeta = extractMetaContent(html, 'og:image');
  const textLines = cleanHtmlToLines(html);
  const parsedFromChunks = parseRecipeFromTextChunks(textLines.join('\n'), titleFromMeta, imageFromMeta);

  if (!parsedFromChunks.title && parsedFromChunks.ingredients.length === 0 && parsedFromChunks.steps.length === 0) {
    const parsedFromSpaBundle = await importFromSpaAppShell(parsedUrl, html);
    if (parsedFromSpaBundle) {
      return parsedFromSpaBundle;
    }
  }

  if (!parsedFromChunks.title && parsedFromChunks.ingredients.length === 0 && parsedFromChunks.steps.length === 0) {
    throw new Error('Could not parse ingredients or instructions from this page.');
  }

  return parsedFromChunks;
}

export async function POST(request: Request) {
  try {
    if (!(await requireUser(request))) return unauthorized();

    const body = (await request.json()) as {
      url?: string;
      imageDataUrl?: string;
      ocrText?: string;
    };

    const url = asNonEmptyString(body?.url);
    const imageDataUrl = asNonEmptyString(body?.imageDataUrl);
    const ocrText = asNonEmptyString(body?.ocrText);

    if (!url && !imageDataUrl && !ocrText) {
      return NextResponse.json({ error: 'Provide either url or OCR text.' }, { status: 400 });
    }

    const imported = url
      ? await importFromUrl(url)
      : ocrText
        ? importFromExtractedText(ocrText, imageDataUrl)
        : (() => {
            throw new Error('No OCR text was provided from the browser.');
          })();

    return NextResponse.json(imported);
  } catch (error) {
    // Parse failures are the user's business and say something useful. Network
    // refusals all read the same, so the response can't be used to probe hosts.
    if (error instanceof BlockedUrlError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : 'Could not import recipe.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
