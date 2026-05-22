'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../AuthContext';
import styles from '../auth/styles.module.scss';

type InvitationState = {
  userExists: boolean;
  email: string;
  familyId: string;
  inviterName: string;
  userId?: string;
};

export default function AcceptInvitationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('inviteToken');
  const { signUpWithEmail, signInWithEmail } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invitationState, setInvitationState] = useState<InvitationState | null>(null);

  // Signup form state
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSigningUp, setIsSigningUp] = useState(false);

  // Login form state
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
          userId: data.userId,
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

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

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

    try {
      setIsSigningUp(true);
      if (invitationState?.email) {
        await signUpWithEmail(invitationState.email, password);
        router.push('/');
      }
    } catch (signupError) {
      const err = signupError as { message?: string; code?: string };
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please log in instead.');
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

    try {
      setIsLoggingIn(true);
      if (invitationState?.email) {
        await signInWithEmail(invitationState.email, loginPassword);
        router.push('/');
      }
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
            className={styles.primaryBtn}
            onClick={() => router.push('/')}
            style={{ marginTop: '20px' }}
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

  // User already exists - show success message
  if (invitationState.userExists) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <h1 className={styles.title}>Welcome! 🎉</h1>
          <p className={styles.subtitle}>
            You&apos;ve successfully joined <strong>{invitationState.inviterName}</strong>&apos;s family!
          </p>
          <p style={{ textAlign: 'center', marginTop: '24px', color: '#555' }}>
            You can now share recipes, meal plans, and grocery lists together.
          </p>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => router.push('/')}
            style={{ marginTop: '20px' }}
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  // User doesn't exist - show signup form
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
            <p style={{ fontSize: '12px', color: '#999', marginTop: '4px' }}>
              This email cannot be changed
            </p>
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

        <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid #eee' }}>
          <p style={{ fontSize: '14px', color: '#666', marginBottom: '12px' }}>
            Already have an account?
          </p>
          <form onSubmit={handleLogin}>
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
              {isLoggingIn ? 'Logging In...' : 'Log In & Join Family'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
