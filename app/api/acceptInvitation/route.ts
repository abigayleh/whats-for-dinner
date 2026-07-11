import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/firebaseConfig';
import { collection, query, where, getDocs } from 'firebase/firestore';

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

    // Check if a user already exists with this email. The actual family join happens
    // client-side after the user authenticates (existing) or signs up (new) — see
    // acceptInvitation/page.tsx + joinFamily — so this route is a pure lookup.
    const usersRef = collection(db, 'users');
    const userQuery = query(usersRef, where('email', '==', email));
    const userSnapshot = await getDocs(userQuery);

    return NextResponse.json({
      success: true,
      userExists: !userSnapshot.empty,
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
