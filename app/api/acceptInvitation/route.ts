import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/firebaseConfig';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { adminAuth } from '@/app/lib/firebaseAdmin';

export async function POST(request: NextRequest) {
  try {
    const { invitationToken } = await request.json();

    if (!invitationToken) {
      return NextResponse.json(
        { error: 'Invitation token is required' },
        { status: 400 }
      );
    }

    // Find the invitation by token
    const invitationsRef = collection(db, 'invitations');
    const q = query(invitationsRef, where('invitationToken', '==', invitationToken));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return NextResponse.json(
        { error: 'Invitation not found or has expired' },
        { status: 404 }
      );
    }

    const invitationDoc = querySnapshot.docs[0];
    const invitationData = invitationDoc.data();
    const { email, familyId, name: inviterName } = invitationData;

    if (!email || !familyId) {
      return NextResponse.json(
        { error: 'Invalid invitation data' },
        { status: 400 }
      );
    }

    // Check if a user already exists with this email. Firebase Auth is the source of
    // truth for "already registered" (a users-collection lookup can miss an Auth account
    // whose profile doc was never written). The actual family join happens client-side
    // after the user authenticates (existing) or signs up (new) — see
    // acceptInvitation/page.tsx + joinFamily — so this route is a pure lookup.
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
    });
  } catch (error) {
    console.error('Accept invitation error:', error);
    return NextResponse.json(
      { error: 'Failed to process invitation' },
      { status: 500 }
    );
  }
}
