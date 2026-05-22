import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/firebaseConfig';
import { collection, query, where, getDocs, doc, getDoc, updateDoc } from 'firebase/firestore';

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

    // Check if user exists with this email
    const usersRef = collection(db, 'users');
    const userQuery = query(usersRef, where('email', '==', email));
    const userSnapshot = await getDocs(userQuery);

    if (userSnapshot.empty) {
      // User doesn't exist - they need to sign up
      return NextResponse.json({
        success: true,
        userExists: false,
        email,
        familyId,
        inviterName,
        invitationToken,
      });
    }

    // User exists - add them to the family
    const userDoc = userSnapshot.docs[0];
    const userId = userDoc.id;

    // Update user with familyId
    await updateDoc(doc(db, 'users', userId), { familyId });

    // Add user to family document
    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    const familyData = familySnap.exists() ? familySnap.data() : {};
    const currentUsers = Array.isArray(familyData.users) ? familyData.users : [];

    const userData = userDoc.data();
    const newMember = {
      userId,
      name: userData.name || 'Unnamed',
      email: userData.email || email,
    };

    // Only add if not already in family
    const alreadyInFamily = currentUsers.some((member) => member.userId === userId);
    if (!alreadyInFamily) {
      await updateDoc(familyRef, {
        users: [...currentUsers, newMember],
      });
    }

    return NextResponse.json({
      success: true,
      userExists: true,
      email,
      familyId,
      inviterName,
      userId,
    });
  } catch (error) {
    console.error('Accept invitation error:', error);
    return NextResponse.json(
      { error: 'Failed to process invitation' },
      { status: 500 }
    );
  }
}
