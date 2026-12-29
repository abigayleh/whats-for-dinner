'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { IconButton, Tooltip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import Dropdown from '../../components/Dropdown/Dropdown';
import { useAuth } from '../AuthContext';
import AppModal from '../../components/Modal/Modal';
import styles from '../auth/styles.module.scss';
import { authedFetch } from '../utils/authedFetch';
import FamilyCodePanel from './FamilyCodePanel';

type UserRecord = {
  id?: string;
  userId?: string;
  name?: string;
  email?: string;
};

type PendingInvitation = {
  id: string;
  email: string;
};

type ReminderType = 'mealPlan' | 'groceries';

type WeekDateOption = {
  key: string;
  fullLabel: string;
};

type MealType = 'Breakfast' | 'Lunch' | 'Dinner';

type MealSlotOption = {
  key: string;
  dateKey: string;
  mealType: MealType;
};

type GroceryListOption = {
  id: string;
  name: string;
};

const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Dinner'];

const buildCurrentWeekDates = (): WeekDateOption[] => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());

  return Array.from({ length: 7 }, (_value, index) => {
    const date = new Date(startOfWeek);
    date.setDate(startOfWeek.getDate() + index);

    return {
      key: date.toISOString().slice(0, 10),
      fullLabel: new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).format(date),
    };
  });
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

// Only surface still-actionable invites: pending, with an expiresAt that hasn't passed.
// Invites with no expiresAt (legacy) or already expired are hidden.
const toPendingInvitations = (invitations: unknown): PendingInvitation[] => {
  if (!Array.isArray(invitations)) {
    return [];
  }

  const now = Date.now();
  return invitations
    .map((invite) => {
      if (!invite || typeof invite !== 'object') return null;
      const candidate = invite as { id?: unknown; email?: unknown; status?: unknown; expiresAt?: { toMillis?: () => number } };
      if (candidate.status !== 'pending') return null;
      const expiresAtMs = candidate.expiresAt?.toMillis?.() ?? null;
      if (expiresAtMs === null || expiresAtMs < now) return null;
      const id = String(candidate.id || '').trim();
      const email = String(candidate.email || '').trim();
      if (!id || !email) return null;
      return { id, email };
    })
    .filter((invite): invite is PendingInvitation => invite !== null);
};

export default function MyFamilyPage() {
  const {
    user,
    getCurrentUserProfile,
    getFamilyForCurrentUser,
    getUsersByIds,
    inviteFamilyMember,
    getFamilyInvitations,
    removeFamilyMember,
  } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [familyUsers, setFamilyUsers] = useState<UserRecord[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);
  const [removingUserId, setRemovingUserId] = useState('');
  // Bumped after joining another family so the member list reloads.
  const [reloadKey, setReloadKey] = useState(0);
  // Invite state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  // Reminder state
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [reminderType, setReminderType] = useState<ReminderType>('mealPlan');
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState('');
  const [weekDateOptions] = useState<WeekDateOption[]>(buildCurrentWeekDates());
  const [selectedMealSlots, setSelectedMealSlots] = useState<string[]>([]);
  const [groceryLists, setGroceryLists] = useState<GroceryListOption[]>([]);
  const [selectedGroceryListId, setSelectedGroceryListId] = useState('');
  const [loadingGroceryLists, setLoadingGroceryLists] = useState(false);
  const [currentUserDisplayName, setCurrentUserDisplayName] = useState('A family member');
  const [statusSuccessMessage, setStatusSuccessMessage] = useState('');

  const reminderCandidates = familyUsers.filter((member) => {
    const memberId = String(member.userId || member.id || '').trim();
    const memberEmail = String(member.email || '').trim();
    return memberId.length > 0 && memberId !== user?.uid && memberEmail.length > 0;
  });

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
        setCurrentUserDisplayName(String(profile?.name || user.email || 'A family member'));
        if (!profile?.familyId) {
          setFamilyUsers([]);
          setPendingInvitations([]);
          return;
        }

        const familyData = await getFamilyForCurrentUser();
        const familyUserIds = toFamilyUserIds(familyData?.users);
        const resolvedUsers = await getUsersByIds(familyUserIds);
        setFamilyUsers(Array.isArray(resolvedUsers) ? resolvedUsers : []);
        setPendingInvitations(toPendingInvitations(await getFamilyInvitations()));
      } catch (loadError) {
        const err = loadError as { message?: string };
        setError(err?.message || 'Could not load family information.');
      } finally {
        setLoading(false);
      }
    };

    loadFamily();
    // Context helpers are recreated every render; depend only on `user` so the
    // family loads once per visit instead of re-firing in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reloadKey]);

  const openInviteModal = () => {
    setError('');
    setStatusSuccessMessage('');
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
      setPendingInvitations(toPendingInvitations(await getFamilyInvitations()));
    } catch (inviteError) {
      const err = inviteError as { message?: string; code?: string };
      setError(err?.message || 'Could not add user to family.');
    } finally {
      setIsInviting(false);
    }
  };

  const resetReminderForm = () => {
    setReminderType('mealPlan');
    setSelectedFamilyMemberId('');
    setSelectedMealSlots([]);
    setSelectedGroceryListId('');
  };

  const openReminderModal = () => {
    setError('');
    setStatusSuccessMessage('');

    if (reminderCandidates.length === 0) {
      setError('Add at least one family member with an email before sending reminders.');
      return;
    }

    resetReminderForm();
    setSelectedFamilyMemberId(String(reminderCandidates[0].userId || reminderCandidates[0].id || ''));
    setIsReminderModalOpen(true);
  };

  const closeReminderModal = () => {
    if (sendingReminder) return;
    setIsReminderModalOpen(false);
  };

  useEffect(() => {
    const loadGroceryLists = async () => {
      if (!isReminderModalOpen || !user?.uid) {
        return;
      }

      try {
        setLoadingGroceryLists(true);
        const familyUserIds = await getFamilyForCurrentUser();
        const normalizedFamilyUserIds = toFamilyUserIds(familyUserIds?.users);
        const targetUserIds = Array.from(new Set([user.uid, ...normalizedFamilyUserIds]));

        const params = new URLSearchParams({ userIds: targetUserIds.join(',') });
        const response = await authedFetch(`/api/myGroceryLists?${params.toString()}`);
        if (!response.ok) {
          throw new Error('Failed to load grocery lists.');
        }

        const payload = await response.json();
        const nextLists = Array.isArray(payload?.groceryLists)
          ? payload.groceryLists
              .map((list: unknown) => {
                if (!list || typeof list !== 'object') {
                  return null;
                }
                const candidate = list as { id?: unknown; name?: unknown };
                const id = String(candidate.id || '').trim();
                const name = String(candidate.name || '').trim();
                if (!id || !name) {
                  return null;
                }
                return { id, name };
              })
              .filter((list: GroceryListOption | null): list is GroceryListOption => list !== null)
          : [];

        setGroceryLists(nextLists);
      } catch (loadError) {
        console.error('Failed to load grocery lists for reminder modal:', loadError);
        setGroceryLists([]);
      } finally {
        setLoadingGroceryLists(false);
      }
    };

    loadGroceryLists();
  }, [isReminderModalOpen, user?.uid, getFamilyForCurrentUser]);

  const toggleMealSlot = (slotKey: string) => {
    setSelectedMealSlots((prev) => {
      if (prev.includes(slotKey)) {
        return prev.filter((candidate) => candidate !== slotKey);
      }
      return [...prev, slotKey];
    });
  };

  const buildMealSlotSummary = () => {
    const allSlots: MealSlotOption[] = weekDateOptions.flatMap((dateOption) =>
      MEAL_TYPES.map((mealType) => ({
        key: `${dateOption.key}:${mealType.toLowerCase()}`,
        dateKey: dateOption.key,
        mealType,
      }))
    );

    return allSlots
      .filter((slot) => selectedMealSlots.includes(slot.key))
      .map((slot) => {
        const matchedDate = weekDateOptions.find((dateOption) => dateOption.key === slot.dateKey);
        return `${matchedDate?.fullLabel || slot.dateKey} - ${slot.mealType}`;
      });
  };

  const handleReminderSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const selectedMember = familyUsers.find((member) => (member.userId || member.id) === selectedFamilyMemberId);
    const targetEmail = String(selectedMember?.email || '').trim();

    if (!selectedFamilyMemberId || !targetEmail) {
      setError('Please choose a family member with a valid email.');
      return;
    }

    if (reminderType === 'mealPlan') {
      const selectedMeals = buildMealSlotSummary();
      if (selectedMeals.length === 0) {
        setError('Please select at least one meal in the week planner.');
        return;
      }
    }

    if (reminderType === 'groceries' && !selectedGroceryListId) {
      setError('Please select a grocery list.');
      return;
    }

    try {
      setSendingReminder(true);
      setError('');
      setStatusSuccessMessage('');

      const response = await authedFetch('/api/emails/sendReminder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reminderType,
          targetEmail,
          targetName: selectedMember?.name || 'Family member',
          requesterName: currentUserDisplayName,
          mealSelections: reminderType === 'mealPlan' ? buildMealSlotSummary() : undefined,
          groceryListId: reminderType === 'groceries' ? selectedGroceryListId : undefined,
          groceryListName:
            reminderType === 'groceries'
              ? groceryLists.find((list) => list.id === selectedGroceryListId)?.name || 'Grocery list'
              : undefined,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(String(payload?.error || 'Failed to send reminder.'));
      }

      setStatusSuccessMessage('Reminder email sent successfully.');
      setIsReminderModalOpen(false);
    } catch (sendError) {
      const err = sendError as { message?: string };
      setError(err?.message || 'Could not send reminder email.');
    } finally {
      setSendingReminder(false);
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
          <p className={styles.authFooterText}>
            <Link href="/login" className={styles.brandLink}>Go to login</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={`${styles.card} ${styles.familyCard}`}>
        <h1 className={styles.title}>My Family</h1>
        <p className={styles.familyIntroText}>
          Added family members will see the same saved recipes and meal plans as you.
        </p>

        {loading && <p>Loading family...</p>}
        {error && <p className={styles.statusError}>{error}</p>}
        {statusSuccessMessage && <p className={styles.statusSuccess}>{statusSuccessMessage}</p>}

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

            {pendingInvitations.length > 0 && (
              <>
                <p className={styles.pendingInvitesTitle}>Pending Invitations</p>
                <ul className={styles.familyList}>
                  {pendingInvitations.map((invite) => (
                    <li key={invite.id} className={styles.familyItem}>
                      <div className={styles.familyMemberInfo}>
                        <p className={styles.familyMemberEmail}>{invite.email}</p>
                      </div>
                      <span className={styles.pendingBadge}>Pending</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {!loading && (
          <FamilyCodePanel
            key={reloadKey}
            memberCount={familyUsers.length}
            onJoined={() => setReloadKey((k) => k + 1)}
          />
        )}

        <button
          type="button"
          className={styles.primaryBtn}
          onClick={openInviteModal}
          disabled={loading}
        >
          Add Family Member
        </button>

        <button
          type="button"
          className={styles.secondaryBtn}
          onClick={openReminderModal}
          disabled={loading}
        >
          Send Reminder
        </button>

        <AppModal
          open={isInviteModalOpen}
          onClose={closeInviteModal}
          width="min(460px, calc(100% - 24px))"
          className={styles.modalCard}
        >
          <h2 className={styles.modalTitle}>Invite Family Member</h2>
          <p className={styles.modalSubtitle}>Enter their email to add their existing account to your family.</p>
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
        </AppModal>

        <AppModal
          open={isReminderModalOpen}
          onClose={closeReminderModal}
          width="min(820px, calc(100% - 24px))"
          className={styles.modalCard}
        >
          <h2 className={styles.modalTitle}>Send Reminder</h2>
          <p className={styles.modalSubtitle}>Choose a family member and reminder type.</p>

          <form onSubmit={handleReminderSubmit}>
              <div className={styles.field}>
                <label htmlFor="reminderFamilyMember">Family Member</label>
                <Dropdown
                  id="reminderFamilyMember"
                  value={selectedFamilyMemberId}
                  onChange={setSelectedFamilyMemberId}
                  ariaLabel="Family member"
                  placeholder="Select family member"
                  options={reminderCandidates.map((member) => ({
                    value: member.userId || member.id || '',
                    label: member.name || member.email || 'Family member',
                  }))}
                />
              </div>

              <div className={styles.field}>
                <label>Reminder Type</label>
                <div className={styles.reminderTypeToggle} role="group" aria-label="Reminder Type">
                  <button
                    type="button"
                    className={`${styles.reminderTypeBtn} ${reminderType === 'mealPlan' ? styles.reminderTypeBtnActive : ''}`}
                    onClick={() => setReminderType('mealPlan')}
                    aria-pressed={reminderType === 'mealPlan'}
                  >
                    Plan meals
                  </button>
                  <button
                    type="button"
                    className={`${styles.reminderTypeBtn} ${reminderType === 'groceries' ? styles.reminderTypeBtnActive : ''}`}
                    onClick={() => setReminderType('groceries')}
                    aria-pressed={reminderType === 'groceries'}
                  >
                    Pick up groceries
                  </button>
                </div>
              </div>

              {reminderType === 'mealPlan' ? (
                <div className={styles.mealPickerSection}>
                  <p className={styles.mealPickerTitle}>Select meals in the current week</p>
                  <div className={styles.mealReminderGrid}>
                    <div className={styles.mealReminderCorner}>Meal Type</div>
                    {weekDateOptions.map((dateOption) => (
                      <div key={dateOption.key} className={styles.mealReminderDayHeader}>
                        {new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }).format(new Date(dateOption.key))}
                      </div>
                    ))}

                    {MEAL_TYPES.map((mealType) => (
                      <React.Fragment key={mealType}>
                        <div
                          className={`${styles.mealReminderTypeHeader} ${
                            mealType === 'Breakfast'
                              ? styles.mealTypeBreakfast
                              : mealType === 'Lunch'
                                ? styles.mealTypeLunch
                                : styles.mealTypeDinner
                          }`}
                        >
                          {mealType}
                        </div>
                        {weekDateOptions.map((dateOption) => {
                          const slotKey = `${dateOption.key}:${mealType.toLowerCase()}`;
                          const isActive = selectedMealSlots.includes(slotKey);

                          return (
                            <button
                              key={slotKey}
                              type="button"
                              className={`${styles.mealReminderCell} ${
                                mealType === 'Breakfast'
                                  ? styles.mealTypeBreakfast
                                  : mealType === 'Lunch'
                                    ? styles.mealTypeLunch
                                    : styles.mealTypeDinner
                              } ${isActive ? styles.mealReminderCellActive : ''}`}
                              onClick={() => toggleMealSlot(slotKey)}
                              aria-pressed={isActive}
                            >
                              {isActive ? 'Selected' : 'Select'}
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={styles.field}>
                  <label htmlFor="groceryListSelect">Grocery List</label>
                  <Dropdown
                    id="groceryListSelect"
                    value={selectedGroceryListId}
                    onChange={setSelectedGroceryListId}
                    disabled={loadingGroceryLists}
                    ariaLabel="Grocery list"
                    placeholder={loadingGroceryLists ? 'Loading lists...' : 'Select grocery list'}
                    options={groceryLists.map((list) => ({ value: list.id, label: list.name }))}
                  />
                </div>
              )}

              <div className={styles.modalActionsRow}>
                <button
                  type="button"
                  className={`${styles.secondaryBtn} ${styles.modalActionBtn}`}
                  onClick={closeReminderModal}
                  disabled={sendingReminder}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`${styles.primaryBtn} ${styles.modalActionBtn}`}
                  disabled={
                    sendingReminder ||
                    !selectedFamilyMemberId ||
                    (reminderType === 'groceries' && !selectedGroceryListId)
                  }
                >
                  {sendingReminder ? 'Sending...' : 'Send Reminder'}
                </button>
              </div>
            </form>
        </AppModal>
      </div>
    </div>
  );
}
