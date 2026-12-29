import { NextResponse } from 'next/server';

import { FamilyCodeError, isValidCode, joinFamilyByCode, normalizeCode } from '../../../lib/familyCode';
import { requireUser, unauthorized } from '../../../lib/requireUser';
import { isDemoEmail } from '../../../lib/demo';
import { captureError } from '../../../lib/captureError';

export const runtime = 'nodejs';

// Joins the family a 6-digit code belongs to, leaving the caller's current one.
// The guess limit and the membership move both live in lib/familyCode.
export async function POST(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();
  if (isDemoEmail(caller.email)) {
    return NextResponse.json({ error: "The demo account can't join a family." }, { status: 403 });
  }

  try {
    const { code: rawCode, name } = await request.json();
    const code = normalizeCode(rawCode);
    if (!isValidCode(code)) {
      return NextResponse.json({ error: 'Enter the 6-digit family code.' }, { status: 400 });
    }

    const result = await joinFamilyByCode({ userId: caller.uid, email: caller.email || '', name, code });
    return NextResponse.json({ success: true, familyId: result.familyId, profile: result.profile });
  } catch (error) {
    if (error instanceof FamilyCodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Join by code error:', error);
    captureError(error, { route: 'POST /api/family/join' });
    return NextResponse.json({ error: 'Could not join that family.' }, { status: 500 });
  }
}
