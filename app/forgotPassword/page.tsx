// /app/forgot-password/page.tsx
'use client';

import React, { useState } from 'react';
import styles from '../auth/styles.module.scss';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email) {
      setError('Please enter your email address.');
      return;
    }

    try {
      const response = await fetch('/api/passwordUpdate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const rawBody = await response.text();
      let data: { error?: string } = {};
      try {
        data = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
          'Could not send reset email right now. Please try again in a moment.'
        );
      }

      setMessage('If an account exists for that email, a reset link has been sent.');
      setEmail('');
    } catch (err) {
      const resetError = err as { message?: string };
      setError(resetError?.message || 'Could not send reset email. Please try again.');
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h2 className={styles.title}>Forgot Password</h2>
        <p className={styles.subtitle}>We&apos;ll send you a reset link.</p>
        {error && <p className={styles.statusError}>{error}</p>}
        {message && <p className={styles.statusSuccess}>{message}</p>}
        <form onSubmit={handleResetPassword}>
          <div className={styles.field}>
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" className={styles.primaryBtn}>
            Send Reset Link
          </button>
        </form>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
