'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../AuthContext';
import styles from '../auth/styles.module.scss';
import { authedFetch } from '../utils/authedFetch';

type InvitationState = {
  userExists: boolean;
  email: string;
  familyId: string;
  inviterName: string;
  // What the join is keyed on: the server resolves the family from the token so
  // the browser never gets to name the family it wants to join.
  invitationToken: string;
  userId?: string;
  invitationId?: string;
};

function AcceptInvitationPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('inviteToken');
  const { signUpWithEmail, signInWithEmail, acceptInvitation } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invitationState, setInvitationState] = useState<InvitationState | null>(null);
  const [joined, setJoined] = useState(false);

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSigningUp, setIsSigningUp] = useState(false);

  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    const processInvitation = async () => {
      if (!inviteToken) {
        setError('No invitation token provided');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await fetch('/api/acceptInvitation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invitationToken: inviteToken }),
        });

        const data = await response.json();

        if (!response.ok) {
          setError(data.error || 'Failed to process invitation');
          setLoading(false);
          return;
        }

        setInvitationState({
          userExists: data.userExists,
          email: data.email,
          familyId: data.familyId,
          inviterName: data.inviterName,
          invitationToken: data.invitationToken,
          userId: data.userId,
          invitationId: data.invitationId,
        });
      } catch (err) {
        const error = err as { message?: string };
        setError(error?.message || 'An error occurred processing your invitation');
      } finally {
        setLoading(false);
      }
    };

    processInvitation();
  }, [inviteToken]);

  // Best-effort onboarding email for new users joining via an invite (mirrors createAccount).
  const sendOnboardingEmail = async (email: string, memberName: string) => {
    try {
      const response = await authedFetch('/api/emails/sendOnboardingEmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name: memberName }),
      });
      if (!response.ok) {
        console.error('Onboarding email failed:', await response.text());
      }
    } catch (emailError) {
      console.error('Error sending onboarding email:', emailError);
    }
  };

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Name is required');
      return;
    }

    if (!password.trim()) {
      setError('Password is required');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    if (!invitationState?.email || !invitationState?.familyId) return;

    try {
      setIsSigningUp(true);
      await signUpWithEmail(invitationState.email, password);
      await acceptInvitation(invitationState.invitationToken, { name: name.trim() });
      await sendOnboardingEmail(invitationState.email, name.trim());
      setJoined(true);
    } catch (signupError) {
      const err = signupError as { message?: string; code?: string };
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please log in with your password instead.');
      } else {
        setError(err?.message || 'Could not create account. Please try again.');
      }
    } finally {
      setIsSigningUp(false);
    }
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!loginPassword.trim()) {
      setError('Password is required');
      return;
    }

    if (!invitationState?.email || !invitationState?.familyId) return;

    try {
      setIsLoggingIn(true);
      await signInWithEmail(invitationState.email, loginPassword);
      await acceptInvitation(invitationState.invitationToken);
      setJoined(true);
    } catch (loginError) {
      const err = loginError as { message?: string };
      setError(err?.message || 'Could not log in. Please try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p>Processing your invitation...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <h1 className={styles.title}>Invitation Error</h1>
          <p className={styles.statusError}>{error}</p>
          <button
            type="button"
            className={`${styles.primaryBtn} ${styles.primaryBtnMt}`}
            onClick={() => router.push('/browse')}
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  if (!invitationState) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p>Loading invitation details...</p>
        </div>
      </div>
    );
  }

  if (joined) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <h1 className={styles.title}>Welcome! 🎉</h1>
          <p className={styles.subtitle}>
            You&apos;ve successfully joined <strong>{invitationState.inviterName}</strong>&apos;s family!
          </p>
          <p className={styles.invitationSharedText}>
            You can now share recipes, meal plans, and grocery lists together.
          </p>
          <button
            type="button"
            className={`${styles.primaryBtn} ${styles.primaryBtnMt}`}
            onClick={() => router.push('/browse')}
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  if (invitationState.userExists) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <h1 className={styles.title}>Join the Family</h1>
          <p className={styles.subtitle}>
            You&apos;ve been invited by <strong>{invitationState.inviterName}</strong> to join What&apos;s for Dinner! Enter your password to join.
          </p>

          {error && <p className={styles.statusError}>{error}</p>}

          <form onSubmit={handleLogin}>
            <div className={styles.field}>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" value={invitationState.email} disabled />
              <p className={styles.fieldHint}>This email cannot be changed</p>
            </div>

            <div className={styles.field}>
              <label htmlFor="loginPassword">Password</label>
              <input
                id="loginPassword"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button type="submit" className={styles.primaryBtn} disabled={isLoggingIn}>
              {isLoggingIn ? 'Joining...' : 'Log In & Join Family'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Create Your Account</h1>
        <p className={styles.subtitle}>
          You&apos;ve been invited by <strong>{invitationState.inviterName}</strong> to join What&apos;s for Dinner!
        </p>

        {error && <p className={styles.statusError}>{error}</p>}

        <form onSubmit={handleSignUp}>
          <div className={styles.field}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={invitationState.email}
              disabled
              placeholder="Your email"
            />
            <p className={styles.fieldHint}>
              This email cannot be changed
            </p>
          </div>

          <div className={styles.field}>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter a password"
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="confirmPassword">Confirm Password</label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
              required
            />
          </div>

          <button type="submit" className={styles.primaryBtn} disabled={isSigningUp}>
            {isSigningUp ? 'Creating Account...' : 'Create Account & Join Family'}
          </button>
        </form>
      </div>
    </div>
  );
}

// useSearchParams() bails out of prerendering unless it sits under a Suspense boundary.
export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={null}>
      <AcceptInvitationPageContent />
    </Suspense>
  );
}
