import { NextResponse } from 'next/server';

import { adminAuth } from '../../lib/firebaseAdmin';
import { GROCERY_CATEGORIES, isGroceryCategory, type GroceryCategory } from '../../utils/groceryCategories';
import { captureError } from '../../lib/captureError';

export const runtime = 'nodejs';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_NAMES = 100;
const MAX_NAME_LENGTH = 120;

type ClassifiedItem = { name?: unknown; category?: unknown };

const SYSTEM_PROMPT = [
  'You label grocery items with the section of a US grocery store where they are found.',
  `Every category must be exactly one of: ${GROCERY_CATEGORIES.join(' | ')}.`,
  'Omit an item entirely when it is unrecognisable, is not sold in a grocery store, or you are unsure — never guess a category.',
  'Reply with JSON only, shaped {"items":[{"name":"<the input name, copied exactly>","category":"<category>"}]}.',
  'Never invent names: every name you return must be one you were given.',
].join('\n');

// Degrading beats failing: unlabelled items still sort (to the bottom) and the
// caller shows the warning. The cause stays in the log, out of the response.
const degraded = (reason: string) => {
  console.warn('Grocery categorisation degraded:', reason);
  return NextResponse.json({ categories: {}, warning: 'Some items could not be labelled automatically.' });
};

// Unlike the other routes here, this one spends money per call, so it verifies
// the caller rather than trusting a client-supplied id.
async function isSignedIn(request: Request): Promise<boolean> {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return false;

  try {
    await adminAuth.verifyIdToken(token);
    return true;
  } catch (error) {
    console.warn('Rejected grocery categorisation request:', error);
    return false;
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isSignedIn(request))) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as { names?: unknown };
    // Deduped case-insensitively: two spellings of one name would otherwise
    // collide in `requested` below and cost the caller a label.
    const names = Array.from(
      new Map(
        (Array.isArray(body?.names) ? body.names : [])
          .map((name) => String(name || '').trim().slice(0, MAX_NAME_LENGTH))
          .filter((name) => name.length > 0)
          .map((name) => [name.toLowerCase(), name] as const)
      ).values()
    ).slice(0, MAX_NAMES);

    if (names.length === 0) {
      return NextResponse.json({ categories: {} }, { status: 200 });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return degraded('OPENROUTER_API_KEY is not set.');
    }

    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.OPENROUTER_HTTP_REFERER ?? 'http://localhost:3000',
        'X-Title': 'Fork Yeah',
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL ?? 'openai/gpt-4o-mini',
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: JSON.stringify({ names }) },
        ],
      }),
    });

    if (!response.ok) {
      return degraded(`OpenRouter returned ${response.status}: ${await response.text()}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    return NextResponse.json({ categories: parseCategories(content, names) }, { status: 200 });
  } catch (error) {
    captureError(error, { route: 'POST /api/groceryCategories' });
    return degraded(`Unexpected error: ${error}`);
  }
}

function parseCategories(content: unknown, names: string[]): Record<string, GroceryCategory> {
  if (typeof content !== 'string') return {};

  let parsed: { items?: unknown };
  try {
    parsed = JSON.parse(content);
  } catch {
    console.error('OpenRouter returned non-JSON content:', content.slice(0, 200));
    return {};
  }

  // Only keep names we actually asked about: the model can echo them back
  // reworded, and a hallucinated key would label an item that does not exist.
  const requested = new Map(names.map((name) => [name.toLowerCase(), name]));
  const categories: Record<string, GroceryCategory> = {};

  (Array.isArray(parsed?.items) ? parsed.items : []).forEach((item: ClassifiedItem) => {
    const requestedName = requested.get(String(item?.name || '').trim().toLowerCase());
    if (requestedName && isGroceryCategory(item?.category)) {
      categories[requestedName] = item.category;
    }
  });

  return categories;
}
