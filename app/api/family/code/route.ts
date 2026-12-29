import { NextResponse } from 'next/server';

import { getFamilyCode } from '../../../lib/familyCode';
import { loadFamilyAccess } from '../../../lib/familyAccess';
import { requireUser, unauthorized } from '../../../lib/requireUser';
import { isDemoEmail } from '../../../lib/demo';
import { captureError } from '../../../lib/captureError';

export const runtime = 'nodejs';

// GET returns the caller's family code (minting one on first use); POST replaces
// it. The family comes from loadFamilyAccess, so you only ever see your own.
async function handle(request: Request, rotate: boolean) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();
  // The shared demo family must never be joinable, so it never gets a code.
  if (isDemoEmail(caller.email)) return NextResponse.json({ code: null, skipped: 'demo' });

  try {
    const { familyId } = await loadFamilyAccess(caller);
    if (!familyId) {
      return NextResponse.json({ error: 'You need a family before sharing a code.' }, { status: 400 });
    }
    return NextResponse.json({ code: await getFamilyCode(familyId, caller.uid, { rotate }) });
  } catch (error) {
    console.error('Family code error:', error);
    captureError(error, { route: `${rotate ? 'POST' : 'GET'} /api/family/code` });
    return NextResponse.json({ error: 'Could not load your family code.' }, { status: 500 });
  }
}

export const GET = (request: Request) => handle(request, false);
export const POST = (request: Request) => handle(request, true);
