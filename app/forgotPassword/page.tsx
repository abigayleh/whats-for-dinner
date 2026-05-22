// /app/forgot-password/page.tsx
'use client';

import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import styles from '../auth/styles.module.scss';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const { resetPassword } = useAuth();

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email) {
      setError('Please enter your email address.');
      return;
    }

    try {
      await resetPassword(email.trim());
      setMessage('A password reset link has been sent to your email address.');
      setEmail('');
    } catch (err) {
      const resetError = err as { code?: string; message?: string };
      if (resetError?.code === 'auth/user-not-found') {
        setError('No account found for that email address.');
        return;
      }
      if (resetError?.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
        return;
      }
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
