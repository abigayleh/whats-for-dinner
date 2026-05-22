'use client';

import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

export function useUserDataContext(user) {
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const [familyUserIds, setFamilyUserIds] = useState([]);
  const [userContextLoading, setUserContextLoading] = useState(false);

  const resolveFamilyUserIds = async (profile, currentUserId) => {
    const normalizedCurrentUserId = typeof currentUserId === 'string' ? currentUserId.trim() : '';
    if (!profile?.familyId) {
      return normalizedCurrentUserId ? [normalizedCurrentUserId] : [];
    }

    const familyId = String(profile.familyId).trim();
    const familiesRef = collection(db, 'families');
    const familyQuery = query(familiesRef, where('familyId', '==', familyId));
    const familyQuerySnap = await getDocs(familyQuery);

    let familyData = null;
    if (!familyQuerySnap.empty) {
      familyData = familyQuerySnap.docs[0].data();
    } else {
      const familyRef = doc(db, 'families', familyId);
      const familySnap = await getDoc(familyRef);
      familyData = familySnap.exists() ? familySnap.data() : null;
    }

    const ids = Array.isArray(familyData?.users) ? familyData.users : []
    if (ids.length === 0) {
      return normalizedCurrentUserId ? [normalizedCurrentUserId] : [];
    }

    return Array.from(new Set(ids));
  };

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

    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('email', '==', normalizedEmail));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      throw new Error('No user found with that email.');
    }

    const targetUserDoc = querySnapshot.docs[0];
    const targetUserData = targetUserDoc.data() || {};
    if (targetUserDoc.id === currentUser.uid) {
      throw new Error('You are already in this family.');
    }

    const previousFamilyId = typeof targetUserData.familyId === 'string' ? targetUserData.familyId.trim() : '';
    if (previousFamilyId && previousFamilyId === profile.familyId) {
      throw new Error('That user is already in your family.');
    }

    let transferringMembers = [];
    if (previousFamilyId) {
      const previousFamilyRef = doc(db, 'families', previousFamilyId);
      const previousFamilySnap = await getDoc(previousFamilyRef);
      const previousFamilyData = previousFamilySnap.exists() ? previousFamilySnap.data() : {};
      transferringMembers = Array.isArray(previousFamilyData.users) ? previousFamilyData.users : [];
    }

    if (transferringMembers.length === 0) {
      transferringMembers = [{
        userId: targetUserDoc.id,
        name: typeof targetUserData.name === 'string' ? targetUserData.name : '',
        email: normalizedEmail,
      }];
    }

    const transferringUserIds = Array.from(new Set(
      transferringMembers
        .map((member) => member?.userId)
        .filter((id) => typeof id === 'string' && id.trim().length > 0)
    ));

    await Promise.all(
      transferringUserIds.map((memberUserId) =>
        setDoc(doc(db, 'users', memberUserId), { familyId: profile.familyId }, { merge: true })
      )
    );

    const currentFamilyRef = doc(db, 'families', profile.familyId);
    const currentFamilySnap = await getDoc(currentFamilyRef);
    const currentFamilyData = currentFamilySnap.exists() ? currentFamilySnap.data() : {};
    const existingMembers = Array.isArray(currentFamilyData.users) ? currentFamilyData.users : [];
    const nextMembers = [
      ...existingMembers.filter((member) => !transferringUserIds.includes(member?.userId)),
      ...transferringMembers,
    ];

    await setDoc(currentFamilyRef, {
      familyId: profile.familyId,
      users: nextMembers,
    }, { merge: true });

    if (previousFamilyId) {
      await deleteDoc(doc(db, 'families', previousFamilyId));
    }

    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(`savedRecipesCache:${currentUser.uid}`);
    }

    await refreshGlobalUserContext(currentUser);

    return { invitedEmail: normalizedEmail, familyId: profile.familyId, targetUserId: targetUserDoc.id };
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

    const existingMembers = Array.isArray(familyData?.users) ? familyData.users : [];
    const existingMemberIds = Array.from(new Set(
      existingMembers
        .map((member) => {
          if (typeof member === 'string') {
            return member.trim();
          }
          if (member && typeof member === 'object') {
            return typeof member.userId === 'string' ? member.userId.trim() : '';
          }
          return '';
        })
        .filter((id) => id.length > 0)
    ));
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

  return {
    currentUserProfile,
    familyUserIds,
    userContextLoading,
    refreshGlobalUserContext,
    createUserProfile,
    inviteFamilyMember,
    removeFamilyMember,
    getCurrentUserProfile,
    getFamilyUserIdsForCurrentUser,
    getFamilyForCurrentUser,
    getUsersByIds,
  };
}
