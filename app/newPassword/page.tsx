'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import styles from '../auth/styles.module.scss';

function NewPasswordPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = String(searchParams.get('token') || '').trim();

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const validateToken = async () => {
      if (!token) {
        setError('Missing reset token.');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/passwordUpdate?token=${encodeURIComponent(token)}`);
        const rawBody = await response.text();
        let data: { error?: string; email?: string } = {};
        try {
          data = rawBody ? JSON.parse(rawBody) : {};
        } catch {
          data = {};
        }

        if (!response.ok) {
          setError(data?.error || 'Invalid or expired reset link.');
          setLoading(false);
          return;
        }

        setEmail(String(data?.email || ''));
      } catch (validationError) {
        const err = validationError as { message?: string };
        setError(err?.message || 'Could not validate reset link.');
      } finally {
        setLoading(false);
      }
    };

    validateToken();
  }, [token]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!password || !confirmPassword) {
      setError('Please complete all fields.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setIsSaving(true);
      const response = await fetch('/api/passwordUpdate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });

      const rawBody = await response.text();
      let data: { error?: string } = {};
      try {
        data = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        setError(data?.error || 'Could not update password.');
        return;
      }

      setMessage('Password updated successfully. Redirecting to login...');
      setTimeout(() => {
        router.push('/login');
      }, 1200);
    } catch (updateError) {
      const err = updateError as { message?: string };
      setError(err?.message || 'Could not update password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Set New Password</h1>
        <p className={styles.subtitle}>Choose a new password for your account.</p>

        {loading && <p>Validating reset link...</p>}
        {!loading && error && <p className={styles.statusError}>{error}</p>}
        {!loading && message && <p className={styles.statusSuccess}>{message}</p>}

        {!loading && !error && (
          <form onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" value={email} disabled />
            </div>

            <div className={styles.field}>
              <label htmlFor="newPassword">New Password</label>
              <input
                id="newPassword"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
                required
              />
            </div>

            <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
              {isSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {!loading && error && (
          <p className={styles.authFooterText}>
            <Link href="/forgotPassword" className={styles.brandLink}>
              Request a new reset link
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

// useSearchParams() bails out of prerendering unless it sits under a Suspense boundary.
export default function NewPasswordPage() {
  return (
    <Suspense fallback={null}>
      <NewPasswordPageContent />
    </Suspense>
  );
}
