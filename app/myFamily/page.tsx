'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { IconButton, Modal, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useAuth } from '../AuthContext';
import styles from '../auth/styles.module.scss';

type UserRecord = {
  id?: string;
  userId?: string;
  name?: string;
  email?: string;
};

const toFamilyUserIds = (familyUsers: unknown): string[] => {
  if (!Array.isArray(familyUsers)) {
    return [];
  }

  return Array.from(new Set(
    familyUsers
      .map((member) => {
        if (typeof member === 'string') {
          return member.trim();
        }
        if (member && typeof member === 'object' && 'userId' in member) {
          const candidate = (member as { userId?: unknown }).userId;
          return typeof candidate === 'string' ? candidate.trim() : '';
        }
        return '';
      })
      .filter((id) => id.length > 0)
  ));
};

export default function MyFamilyPage() {
  const {
    user,
    getCurrentUserProfile,
    getFamilyForCurrentUser,
    getUsersByIds,
    inviteFamilyMember,
    removeFamilyMember,
  } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [familyUsers, setFamilyUsers] = useState<UserRecord[]>([]);
  const [removingUserId, setRemovingUserId] = useState('');
  // Invite state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);

  useEffect(() => {
    const loadFamily = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');
        setInviteEmail('');

        const profile = await getCurrentUserProfile();
        if (!profile?.familyId) {
          setFamilyUsers([]);
          return;
        }

        const familyData = await getFamilyForCurrentUser();
        const familyUserIds = toFamilyUserIds(familyData?.users);
        const resolvedUsers = await getUsersByIds(familyUserIds);
        setFamilyUsers(Array.isArray(resolvedUsers) ? resolvedUsers : []);
      } catch (loadError) {
        const err = loadError as { message?: string };
        setError(err?.message || 'Could not load family information.');
      } finally {
        setLoading(false);
      }
    };

    loadFamily();
  }, [user, getCurrentUserProfile, getFamilyForCurrentUser, getUsersByIds]);

  const openInviteModal = () => {
    setError('');
    setInviteEmail('');
    setIsInviteModalOpen(true);
  };

  const closeInviteModal = () => {
    if (isInviting) return;
    setIsInviteModalOpen(false);
  };

  const handleInviteSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      setIsInviting(true);
      await inviteFamilyMember(inviteEmail);
      setError('');
      setIsInviteModalOpen(false);
      const familyData = await getFamilyForCurrentUser();
      const familyUserIds = toFamilyUserIds(familyData?.users);
      const resolvedUsers = await getUsersByIds(familyUserIds);
      setFamilyUsers(Array.isArray(resolvedUsers) ? resolvedUsers : []);
    } catch (inviteError) {
      const err = inviteError as { message?: string; code?: string };
      setError(err?.message || 'Could not add user to family.');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (member: UserRecord) => {
    const memberId = member.userId || member.id;
    if (!memberId || !user?.uid || memberId === user.uid) return;

    try {
      setError('');
      setRemovingUserId(memberId);
      await removeFamilyMember(memberId);
      setFamilyUsers((prev) => prev.filter((candidate) => (candidate.userId || candidate.id) !== memberId));
    } catch (removeError) {
      const err = removeError as { message?: string };
      setError(err?.message || 'Could not remove family member.');
    } finally {
      setRemovingUserId('');
    }
  };

  if (!user) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <h1 className={styles.title}>My Family</h1>
          <p className={styles.subtitle}>Please log in to view your family.</p>
          <p style={{ textAlign: 'center', marginTop: '12px' }}>
            <Link href="/login" style={{ color: 'var(--brand-strong)', fontWeight: 700 }}>Go to login</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={`${styles.card} ${styles.familyCard}`}>
        <h1 className={styles.title}>My Family</h1>
        <p style={{ marginTop: '6px', marginBottom: '12px', color: '#425348', fontWeight: 600 }}>
          Added family members will see the same saved recipes and meal plans as you.
        </p>

        {loading && <p>Loading family...</p>}
        {error && <p className={styles.statusError}>{error}</p>}

        {!loading && !error && (
          <div className={styles.familySection}>
            {familyUsers.length > 0 ? (
              <ul className={styles.familyList}>
                {familyUsers.map((member, index) => (
                  <li key={`${member.userId || member.id || 'member'}-${index}`} className={styles.familyItem}>
                    <div className={styles.familyMemberInfo}>
                      <p className={styles.familyMemberName}>{member.name || 'Unnamed family member'}</p>
                      {member.email && <p className={styles.familyMemberEmail}>{member.email}</p>}
                    </div>
                    {(member.userId || member.id) === user?.uid ? (
                      <span className={styles.youBadge}>You</span>
                    ) : (
                      <Tooltip title="Remove from family" arrow>
                        <span>
                          <IconButton
                            className={styles.removeMemberBtn}
                            onClick={() => handleRemoveMember(member)}
                            disabled={removingUserId === (member.userId || member.id)}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No listed members yet.</p>
            )}
          </div>
        )}

        <button
          type="button"
          className={styles.primaryBtn}
          onClick={openInviteModal}
          disabled={loading}
        >
          Add Family Member
        </button>

        <Modal open={isInviteModalOpen} onClose={closeInviteModal}>
          <div className={styles.card} style={{ maxWidth: '460px', margin: '10vh auto 0' }}>
            <h2 className={styles.title} style={{ fontSize: '24px' }}>Invite Family Member</h2>
            <p className={styles.subtitle}>Enter their email to add their existing account to your family.</p>
            <form onSubmit={handleInviteSubmit}>
              <div className={styles.field}>
                <label htmlFor="inviteEmail">Email</label>
                <input
                  id="inviteEmail"
                  type="email"
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
              <button type="submit" className={styles.primaryBtn} disabled={isInviting || !inviteEmail.trim()}>
                {isInviting ? 'Adding...' : 'Add to Family'}
              </button>
            </form>
          </div>
        </Modal>
      </div>
    </div>
  );
}
