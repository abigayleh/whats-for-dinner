import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';

import { loadFamilyAccess } from '../../lib/familyAccess';
import { adminDb } from '../../lib/firebaseAdmin';
import { requireUser, unauthorized } from '../../lib/requireUser';
import { isDemoEmail } from '../../lib/demo';
import { captureError } from '../../lib/captureError';

export const runtime = 'nodejs';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Invitations used to be written straight from the browser, with familyId read
// off the caller's own (client-written) profile. That made the invitation itself
// forgeable: an attacker could write one addressed to their own email naming a
// family they had never been in, then redeem it at PUT /api/acceptInvitation and
// pass its email check — because both sides of that check were theirs. The family
// here comes from loadFamilyAccess, so you can only ever invite into a family the
// server agrees you are in.
export async function POST(request: Request) {
  try {
    const caller = await requireUser(request);
    if (!caller) return unauthorized();
    // Demo account: don't mint real family invitations for a shared demo user.
    if (isDemoEmail(caller.email)) return NextResponse.json({ ok: true, skipped: 'demo' }, { status: 200 });

    const { email } = await request.json();
    const normalizedEmail = String(email || '')
      .trim()
      .toLowerCase();
    if (!normalizedEmail) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const family = await loadFamilyAccess(caller);
    if (!family.familyId) {
      return NextResponse.json(
        { error: 'You need a family before inviting members.' },
        { status: 400 }
      );
    }

    if (family.emails.has(normalizedEmail)) {
      return NextResponse.json({ error: 'They are already in your family.' }, { status: 400 });
    }

    const inviterSnapshot = await adminDb.collection('users').doc(caller.uid).get();
    const inviterName = String(inviterSnapshot.data()?.name || '').trim() || 'A family member';

    // Server-side randomUUID has no insecure fallback path, unlike the client
    // helper that degraded to Date.now() + Math.random() outside secure contexts.
    const invitationToken = randomUUID();
    const createdAt = new Date();
    const invitationRef = adminDb.collection('invitations').doc();

    await invitationRef.set({
      email: normalizedEmail,
      familyId: family.familyId,
      invitationToken,
      name: inviterName,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + INVITE_TTL_MS),
      status: 'pending',
      createdBy: caller.uid,
    });

    return NextResponse.json({
      success: true,
      invitationId: invitationRef.id,
      invitationToken,
      inviterName,
      familyId: family.familyId,
    });
  } catch (error) {
    console.error('Create invitation error:', error);
    captureError(error, { route: 'POST /api/invitations' });
    return NextResponse.json({ error: 'Failed to create invitation' }, { status: 500 });
  }
}
