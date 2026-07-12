'use client';

import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import {
  normalizeFamilyUserIds,
  resolveFamilyUserIds as resolveFamilyUserIdsForFamily,
  joinFamilyCore,
} from './familyData';

// Generate a UUID v4
const generateUUID = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

export function useUserDataContext(user) {
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const [familyUserIds, setFamilyUserIds] = useState([]);
  const [userContextLoading, setUserContextLoading] = useState(false);

  const resolveFamilyUserIds = (profile, currentUserId) =>
    resolveFamilyUserIdsForFamily(db, profile?.familyId, currentUserId);

  const refreshGlobalUserContext = async (targetUser = auth.currentUser) => {
    if (!targetUser?.uid) {
      setCurrentUserProfile(null);
      setFamilyUserIds([]);
      return { profile: null, familyUserIds: [] };
    }

    setUserContextLoading(true);
    try {
      const userRef = doc(db, 'users', targetUser.uid);
      const userSnap = await getDoc(userRef);
      const profile = userSnap.exists() ? { id: userSnap.id, ...userSnap.data() } : null;
      const nextFamilyUserIds = await resolveFamilyUserIds(profile, targetUser.uid);

      setCurrentUserProfile(profile);
      setFamilyUserIds(nextFamilyUserIds);

      return { profile, familyUserIds: nextFamilyUserIds };
    } catch (error) {
      console.error('Error refreshing user context:', error);
      setCurrentUserProfile(null);
      setFamilyUserIds(targetUser?.uid ? [targetUser.uid] : []);
      return { profile: null, familyUserIds: targetUser?.uid ? [targetUser.uid] : [] };
    } finally {
      setUserContextLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const loadContext = async () => {
      if (!user?.uid) {
        setCurrentUserProfile(null);
        setFamilyUserIds([]);
        return;
      }

      const result = await refreshGlobalUserContext(user);
      if (!isMounted) {
        return;
      }

      if (!result.profile) {
        setCurrentUserProfile(null);
      }
    };

    loadContext();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const getCurrentUserProfile = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      return null;
    }

    if (currentUserProfile?.id === currentUser.uid) {
      return currentUserProfile;
    }

    const userRef = doc(db, 'users', currentUser.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      return null;
    }

    const profile = { id: userSnap.id, ...userSnap.data() };
    setCurrentUserProfile(profile);
    return profile;
  };

  const getFamilyUserIdsForCurrentUser = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser?.uid) {
      return [];
    }

    if (Array.isArray(familyUserIds) && familyUserIds.length > 0) {
      return familyUserIds;
    }

    const profile = await getCurrentUserProfile();
    console.log(profile)
    if (!profile?.familyId) {
      setFamilyUserIds([currentUser.uid]);
      return [currentUser.uid];
    }

    const nextFamilyUserIds = await resolveFamilyUserIds(profile, currentUser.uid);
    console.log(nextFamilyUserIds)
    setFamilyUserIds(nextFamilyUserIds);
    return nextFamilyUserIds;
  };

  const getFamilyForCurrentUser = async () => {
    const profile = await getCurrentUserProfile();
    const familyId = profile?.familyId;

    if (!familyId) {
      return null;
    }

    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);

    if (familySnap.exists()) {
      return { id: familySnap.id, ...familySnap.data() };
    }

    const familiesRef = collection(db, 'families');
    const q = query(familiesRef, where('familyId', '==', familyId));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return null;
    }

    const firstFamily = querySnapshot.docs[0];
    return { id: firstFamily.id, ...firstFamily.data() };
  };

  const getUsersByIds = async (userIds = []) => {
    if (userIds.length === 0) {
      return [];
    }

    const users = await Promise.all(
      userIds.map(async (id) => {
        console.log('Searching for:', id);

        try {
          const userRef = doc(db, 'users', id);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            console.log(userSnap.data())
            return {
              ...userSnap.data(),
              id: userSnap.id,
            };
          }

          const usersRef = collection(db, 'users');
          const q = query(usersRef, where('userId', '==', id));
          const querySnapshot = await getDocs(q);

          if (querySnapshot.empty) {
            return null;
          }

          const firstMatch = querySnapshot.docs[0];

          return {
            ...firstMatch.data(),
            id: firstMatch.id,
          };
        } catch (error) {
          console.error('Error resolving user by id:', id, error);
          return null;
        }
      })
    );

    console.log(users);

    return users.filter(Boolean);
  };

  const createUserProfile = async (name) => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('User not authenticated');
    }

    const trimmedName = String(name || '').trim();
    if (!trimmedName) {
      throw new Error('Name is required');
    }

    const userRef = doc(db, 'users', currentUser.uid);
    const userSnap = await getDoc(userRef);
    const existingData = userSnap.exists() ? userSnap.data() : {};
    const normalizedEmail = String(currentUser.email || '').trim().toLowerCase();
    const familyId = typeof existingData.familyId === 'string' && existingData.familyId.trim().length > 0
      ? existingData.familyId
      : (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

    await setDoc(userRef, {
      userId: currentUser.uid,
      name: trimmedName,
      email: normalizedEmail,
      signupEmail: normalizedEmail,
      permission: 'ADMIN',
      familyId,
    }, { merge: true });

    const familyRef = doc(db, 'families', familyId);
    const familySnap = await getDoc(familyRef);
    const existingFamilyData = familySnap.exists() ? familySnap.data() : {};
    const existingUsers = Array.isArray(existingFamilyData.users) ? existingFamilyData.users : [];
    const nextUsers = [
      ...existingUsers.filter((member) => member !== currentUser.uid),
      currentUser.uid,
    ];

    await setDoc(familyRef, {
      familyId,
      users: nextUsers,
    }, { merge: true });

    await refreshGlobalUserContext(currentUser);

    return {
      userId: currentUser.uid,
      name: trimmedName,
      email: normalizedEmail,
      signupEmail: normalizedEmail,
      permission: 'ADMIN',
      familyId,
    };
  };

  const inviteFamilyMember = async (email) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('User not authenticated');
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      throw new Error('Email is required');
    }

    const profile = await getCurrentUserProfile();
    if (!profile?.familyId) {
      throw new Error('You need a family ID before inviting members.');
    }

    // Generate invitation token
    const invitationToken = generateUUID();

    // Create invitation in Firestore. Invitations expire 7 days after creation.
    const invitationsRef = collection(db, 'invitations');
    const invitationRef = doc(invitationsRef);
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + 7 * 24 * 60 * 60 * 1000);

    await setDoc(invitationRef, {
      email: normalizedEmail,
      familyId: profile.familyId,
      invitationToken,
      name: profile.name || 'A family member',
      createdAt,
      expiresAt,
      status: 'pending',
    });

    // Send invitation email
    try {
      const response = await fetch('/api/emails/sendFamilyInvitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          inviterName: profile.name || 'A family member',
          invitationToken,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send invitation email');
      }
    } catch (emailError) {
      console.error('Error sending invitation email:', emailError);
      throw new Error('Invitation created but email could not be sent. Please share the link manually.');
    }

    return { 
      invitedEmail: normalizedEmail, 
      familyId: profile.familyId,
      invitationToken,
    };
  };

  const removeFamilyMember = async (memberUserId) => {
    const currentUser = auth.currentUser;
    if (!currentUser?.uid) {
      throw new Error('User not authenticated');
    }

    const normalizedMemberUserId = String(memberUserId || '').trim();
    if (!normalizedMemberUserId) {
      throw new Error('Invalid family member.');
    }

    if (normalizedMemberUserId === currentUser.uid) {
      throw new Error('You cannot remove yourself from your family.');
    }

    const profile = await getCurrentUserProfile();
    if (!profile?.familyId) {
      throw new Error('No family found for current user.');
    }

    const familyRef = doc(db, 'families', profile.familyId);
    const familySnap = await getDoc(familyRef);
    const familyData = familySnap.exists() ? familySnap.data() : null;

    const existingMemberIds = normalizeFamilyUserIds(familyData?.users);
    const nextMembers = existingMemberIds.filter((id) => id !== normalizedMemberUserId);

    // 1) Update current family by removing the selected user.
    await setDoc(familyRef, {
      familyId: profile.familyId,
      users: nextMembers,
    }, { merge: true });

    const removedUserRef = doc(db, 'users', normalizedMemberUserId);

    const newFamilyId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    // 2) Create a new family object for the removed user.
    await setDoc(doc(db, 'families', newFamilyId), {
      familyId: newFamilyId,
      users: [normalizedMemberUserId],
    }, { merge: true });

    // 3) Update removed user's profile to point to the new family.
    await setDoc(removedUserRef, {
      familyId: newFamilyId,
    }, { merge: true });

    await refreshGlobalUserContext(currentUser);

    return {
      removedUserId: normalizedMemberUserId,
      previousFamilyId: profile.familyId,
      newFamilyId,
    };
  };

  // Join the authenticated user to an existing family (from an accepted invitation).
  // Replaces any previous familyId; creates the profile if it doesn't exist yet (new accounts).
  const joinFamily = async (familyId, { name } = {}) => {
    const currentUser = auth.currentUser;
    if (!currentUser?.uid) {
      throw new Error('User not authenticated');
    }

    const result = await joinFamilyCore(db, {
      userId: currentUser.uid,
      email: currentUser.email,
      name,
      targetFamilyId: familyId,
    });

    await refreshGlobalUserContext(currentUser);

    return { familyId: result.familyId };
  };

  // Mark an invitation as accepted after the invited user joins the family.
  const markInvitationAccepted = async (invitationId) => {
    const id = String(invitationId || '').trim();
    if (!id) return;
    await setDoc(doc(db, 'invitations', id), {
      status: 'accepted',
      acceptedAt: new Date(),
    }, { merge: true });
  };

  // All invitations for the current user's family (used to show pending invites).
  const getFamilyInvitations = async () => {
    const profile = await getCurrentUserProfile();
    if (!profile?.familyId) return [];
    const invitationsRef = collection(db, 'invitations');
    const snap = await getDocs(query(invitationsRef, where('familyId', '==', profile.familyId)));
    return snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  };

  return {
    currentUserProfile,
    familyUserIds,
    userContextLoading,
    refreshGlobalUserContext,
    createUserProfile,
    joinFamily,
    inviteFamilyMember,
    markInvitationAccepted,
    getFamilyInvitations,
    removeFamilyMember,
    getCurrentUserProfile,
    getFamilyUserIdsForCurrentUser,
    getFamilyForCurrentUser,
    getUsersByIds,
  };
}
