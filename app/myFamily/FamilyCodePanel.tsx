'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import AppModal from '../../components/Modal/Modal';
import styles from '../auth/styles.module.scss';
import { authedFetch } from '../utils/authedFetch';

type Props = { memberCount: number; onJoined: () => void };

const requestCode = async (method: 'GET' | 'POST') => {
  const response = await authedFetch('/api/family/code', { method });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || 'Could not load your family code.');
  return (data?.code as string | null) ?? null;
};

// The family's 6-digit join code (copy / regenerate) and the "join with a code"
// flow. The server mints the code on first read; demo accounts get none.
export default function FamilyCodePanel({ memberCount, onJoined }: Props) {
  const { joinFamilyByCode } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');

  useEffect(() => {
    requestCode('GET').then(setCode).catch((e) => setError(e.message));
  }, []);

  const copy = async () => {
    if (!code) return;
    // Clipboard is unavailable outside secure contexts; the code stays selectable.
    const ok = await navigator.clipboard?.writeText(code).then(() => true, () => false);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const rotate = async () => {
    setBusy(true);
    setError('');
    try {
      setCode(await requestCode('POST'));
      setConfirmRotate(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const join = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setJoinError('');
    try {
      await joinFamilyByCode(joinCode);
      setJoinOpen(false);
      onJoined();
    } catch (e) {
      setJoinError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {error && <p className={styles.statusError}>{error}</p>}
      {code && (
        <div className={styles.familyCode}>
          <p className={styles.pendingInvitesTitle}>Family code</p>
          <p className={styles.familyCodeValue}>{code}</p>
          <p className={styles.familyIntroText}>
            {confirmRotate ? 'Your current code will stop working.' : 'Share this code so family members can join.'}
          </p>
          <div className={styles.familyCodeActions}>
            {confirmRotate ? (
              <>
                <button type="button" className={styles.secondaryBtn} onClick={() => setConfirmRotate(false)} disabled={busy}>
                  Cancel
                </button>
                <button type="button" className={styles.secondaryBtn} onClick={rotate} disabled={busy}>
                  {busy ? 'Making...' : 'Make new code'}
                </button>
              </>
            ) : (
              <>
                <button type="button" className={styles.secondaryBtn} onClick={copy}>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                <button type="button" className={styles.secondaryBtn} onClick={() => setConfirmRotate(true)}>
                  New code
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        className={styles.secondaryBtn}
        onClick={() => { setJoinCode(''); setJoinError(''); setJoinOpen(true); }}
      >
        Join a Family
      </button>

      <AppModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        busy={busy}
        width="min(460px, calc(100% - 24px))"
        className={styles.modalCard}
      >
        <h2 className={styles.modalTitle}>Join a Family</h2>
        <p className={styles.modalSubtitle}>Enter the 6-digit code from a family member&apos;s My Family page.</p>
        {memberCount > 1 && (
          <p className={styles.statusError}>
            You&apos;ll leave your current family. Your own recipes and lists move with you.
          </p>
        )}
        {joinError && <p className={styles.statusError}>{joinError}</p>}
        <form onSubmit={join}>
          <div className={styles.field}>
            <label htmlFor="familyCode">Family code</label>
            <input
              id="familyCode"
              inputMode="numeric"
              autoComplete="off"
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
            />
          </div>
          <button type="submit" className={styles.primaryBtn} disabled={busy || joinCode.length !== 6}>
            {busy ? 'Joining...' : memberCount > 1 ? 'Leave and join' : 'Join'}
          </button>
        </form>
      </AppModal>
    </>
  );
}
