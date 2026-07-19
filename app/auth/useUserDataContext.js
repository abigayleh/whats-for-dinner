'use client';

import { useEffect, useState } from 'react';
import { collection, doc, documentId, getDoc, getDocs, query, runTransaction, setDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import {
  normalizeFamilyUserIds,
  resolveFamilyUserIds as resolveFamilyUserIdsForFamily,
} from './familyData';
import { authedFetch } from '../utils/authedFetch';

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

  // Pass `knownProfile` to skip re-reading the user doc when the caller just
  // wrote it (create-account / join-family) — saves a redundant round-trip.
  const refreshGlobalUserContext = async (targetUser = auth.currentUser, knownProfile) => {
    if (!targetUser?.uid) {
      setCurrentUserProfile(null);
      setFamilyUserIds([]);
      return { profile: null, familyUserIds: [] };
    }

    setUserContextLoading(true);
    try {
      let profile = knownProfile;
      if (profile === undefined) {
        const userSnap = await getDoc(doc(db, 'users', targetUser.uid));
        profile = userSnap.exists() ? { id: userSnap.id, ...userSnap.data() } : null;
      }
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
    if (!profile?.familyId) {
      setFamilyUserIds([currentUser.uid]);
      return [currentUser.uid];
    }

    const nextFamilyUserIds = await resolveFamilyUserIds(profile, currentUser.uid);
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
    const ids = Array.from(new Set(userIds.map((id) => String(id || '').trim()).filter(Boolean)));
    if (ids.length === 0) {
      return [];
    }

    // User docs are keyed by UID as the doc id — fetch in batched `in` queries
    // (30 ids/chunk) instead of one round-trip per member.
    const found = new Map();
    const usersRef = collection(db, 'users');
    for (let i = 0; i < ids.length; i += 30) {
      const chunk = ids.slice(i, i + 30);
      const snap = await getDocs(query(usersRef, where(documentId(), 'in', chunk)));
      snap.forEach((docSnap) => found.set(docSnap.id, { ...docSnap.data(), id: docSnap.id }));
    }

    // Fall back to a userId-field lookup for any legacy docs not keyed by UID.
    const missing = ids.filter((id) => !found.has(id));
    if (missing.length > 0) {
      await Promise.all(
        missing.map(async (id) => {
          try {
            const snap = await getDocs(query(usersRef, where('userId', '==', id)));
            if (snap.empty) return;
            const match = snap.docs[0];
            found.set(id, { ...match.data(), id: match.id });
          } catch (error) {
            console.error('Error resolving user by id:', id, error);
          }
        })
      );
    }

    return ids.map((id) => found.get(id)).filter(Boolean);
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

    const profile = {
      id: currentUser.uid,
      userId: currentUser.uid,
      name: trimmedName,
      email: normalizedEmail,
      signupEmail: normalizedEmail,
      permission: 'ADMIN',
      familyId,
    };
    await refreshGlobalUserContext(currentUser, profile);

    return profile;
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

    // The invitation is written by the server, which takes familyId from the
    // caller's verified membership. Writing it here let anyone mint an invite
    // into any family and then redeem it as themselves.
    const createResponse = await authedFetch('/api/invitations', {
      method: 'POST',
      body: JSON.stringify({ email: normalizedEmail }),
    });

    const created = await createResponse.json().catch(() => ({}));
    if (!createResponse.ok) {
      throw new Error(created?.error || 'Could not create the invitation.');
    }

    const { invitationToken, inviterName } = created;

    // Send invitation email
    try {
      const response = await authedFetch('/api/emails/sendFamilyInvitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          inviterName,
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
      familyId: created.familyId,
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
    const removedUserRef = doc(db, 'users', normalizedMemberUserId);
    const newFamilyId = generateUUID();
    const newFamilyRef = doc(db, 'families', newFamilyId);

    // All three writes (drop from the old family, create the new one, repoint
    // the removed user) happen in one transaction so a mid-way failure can't
    // orphan the removed user — same discipline as joinFamilyAndConsumeInvitation.
    await runTransaction(db, async (tx) => {
      const familySnap = await tx.get(familyRef);
      const familyData = familySnap.exists() ? familySnap.data() : null;

      const existingMemberIds = normalizeFamilyUserIds(familyData?.users);
      const nextMembers = existingMemberIds.filter((id) => id !== normalizedMemberUserId);

      // 1) Update current family by removing the selected user.
      tx.set(familyRef, {
        familyId: profile.familyId,
        users: nextMembers,
      }, { merge: true });

      // 2) Create a new family object for the removed user.
      tx.set(newFamilyRef, {
        familyId: newFamilyId,
        users: [normalizedMemberUserId],
      }, { merge: true });

      // 3) Update removed user's profile to point to the new family.
      tx.set(removedUserRef, {
        familyId: newFamilyId,
      }, { merge: true });
    });

    await refreshGlobalUserContext(currentUser);

    return {
      removedUserId: normalizedMemberUserId,
      previousFamilyId: profile.familyId,
      newFamilyId,
    };
  };

  // Redeem an invitation and join its family. The membership write happens on the
  // server (PUT /api/acceptInvitation), which checks the caller's verified email
  // against the invitation. This deliberately takes a token rather than a familyId:
  // the old client-side joinFamily(familyId) let any signed-in user join any family
  // straight from the console, since nothing tied the caller to an invite.
  const acceptInvitation = async (invitationToken, { name } = {}) => {
    const currentUser = auth.currentUser;
    if (!currentUser?.uid) {
      throw new Error('User not authenticated');
    }

    const response = await authedFetch('/api/acceptInvitation', {
      method: 'PUT',
      body: JSON.stringify({ invitationToken, name }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.error || 'Could not join this family.');
    }

    await refreshGlobalUserContext(currentUser, payload.profile);

    return { familyId: payload.familyId };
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
    acceptInvitation,
    inviteFamilyMember,
    getFamilyInvitations,
    removeFamilyMember,
    getCurrentUserProfile,
    getFamilyUserIdsForCurrentUser,
    getFamilyForCurrentUser,
    getUsersByIds,
  };
}
