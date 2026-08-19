import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/app/lib/firebaseAdmin';
import { InvitationError, joinFamilyAndConsumeInvitation } from '@/app/lib/familyJoin';
import { forbidden, requireUser, unauthorized } from '@/app/lib/requireUser';
import { captureError } from '@/app/lib/captureError';

export async function POST(request: NextRequest) {
  try {
    const { invitationToken } = await request.json();

    if (!invitationToken) {
      return NextResponse.json(
        { error: 'Invitation token is required' },
        { status: 400 }
      );
    }

    // Find the invitation by token. Reads via admin so this stays a pre-auth
    // lookup even after client reads of invitations are locked to family members.
    const querySnapshot = await adminDb
      .collection('invitations')
      .where('invitationToken', '==', String(invitationToken))
      .limit(1)
      .get();

    if (querySnapshot.empty) {
      return NextResponse.json(
        { error: 'Invitation not found or has expired' },
        { status: 404 }
      );
    }

    const invitationDoc = querySnapshot.docs[0];
    const invitationData = invitationDoc.data();
    const { email, familyId, name: inviterName, status, expiresAt } = invitationData;

    if (!email || !familyId) {
      return NextResponse.json(
        { error: 'Invalid invitation data' },
        { status: 400 }
      );
    }

    if (status === 'accepted') {
      return NextResponse.json(
        { error: 'This invitation has already been accepted.' },
        { status: 400 }
      );
    }

    // Missing expiresAt (legacy invites) never expires; otherwise reject if past due.
    const expiresAtMs = expiresAt?.toMillis?.() ?? (expiresAt ? new Date(expiresAt).getTime() : null);
    if (expiresAtMs && expiresAtMs < Date.now()) {
      return NextResponse.json(
        { error: 'This invitation has expired.' },
        { status: 400 }
      );
    }

    // Check if a user already exists with this email. Firebase Auth is the source of
    // truth for "already registered" (a users-collection lookup can miss an Auth account
    // whose profile doc was never written). POST stays a pre-auth lookup so the page can
    // render the invite before anyone signs in; PUT below performs the actual join.
    let userExists = false;
    try {
      await adminAuth.getUserByEmail(email);
      userExists = true;
    } catch (lookupError) {
      const code = (lookupError as { code?: string })?.code;
      if (code !== 'auth/user-not-found') throw lookupError;
    }

    return NextResponse.json({
      success: true,
      userExists,
      email,
      familyId,
      inviterName,
      invitationToken,
      invitationId: invitationDoc.id,
    });
  } catch (error) {
    console.error('Accept invitation error:', error);
    captureError(error, { route: 'POST /api/acceptInvitation' });
    return NextResponse.json(
      { error: 'Failed to process invitation' },
      { status: 500 }
    );
  }
}

// The join itself. This used to happen in the browser via joinFamily(), which
// meant nothing checked that the caller was the person who was invited — any
// signed-in user could call joinFamily('<any-family-id>') from the console and
// read that family's recipes, meal plans, and grocery lists. The membership
// write now only ever happens here, behind a verified token whose email must
// match the invitation.
export async function PUT(request: NextRequest) {
  try {
    const caller = await requireUser(request);
    if (!caller) return unauthorized();

    const { invitationToken, name } = await request.json();
    if (!invitationToken) {
      return NextResponse.json({ error: 'Invitation token is required' }, { status: 400 });
    }

    const matches = await adminDb
      .collection('invitations')
      .where('invitationToken', '==', String(invitationToken))
      .limit(1)
      .get();

    const invitationDoc = matches.docs[0];
    const invitation = invitationDoc?.data();
    if (!invitation?.email || !invitation?.familyId) {
      return NextResponse.json({ error: 'Invitation not found or has expired' }, { status: 404 });
    }

    // Missing expiresAt (legacy invites) never expires; otherwise reject if past due.
    const expiresAtMs =
      invitation.expiresAt?.toMillis?.() ??
      (invitation.expiresAt ? new Date(invitation.expiresAt).getTime() : null);
    if (expiresAtMs && expiresAtMs < Date.now()) {
      return NextResponse.json({ error: 'This invitation has expired.' }, { status: 400 });
    }

    // The one check the client-side join never made. caller.email comes from the
    // verified token, so it cannot be claimed — unlike users/{uid}.email.
    const invitedEmail = String(invitation.email).trim().toLowerCase();
    const callerEmail = String(caller.email || '').trim().toLowerCase();
    if (!callerEmail || callerEmail !== invitedEmail) return forbidden();

    const result = await joinFamilyAndConsumeInvitation({
      userId: caller.uid,
      email: callerEmail,
      name,
      targetFamilyId: String(invitation.familyId),
      invitationId: invitationDoc.id,
    });

    return NextResponse.json({ success: true, familyId: result.familyId, profile: result.profile });
  } catch (error) {
    if (error instanceof InvitationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Join family error:', error);
    captureError(error, { route: 'PUT /api/acceptInvitation' });
    return NextResponse.json({ error: 'Failed to join family' }, { status: 500 });
  }
}
