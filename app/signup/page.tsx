'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../AuthContext';
import GoogleIcon from '@mui/icons-material/Google';
import styles from '../auth/styles.module.scss';

const SignUpPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const { signUpWithEmail, signInWithGoogle } = useAuth();
  const router = useRouter();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      await signUpWithEmail(email, password);
      router.push('/createAccount');
    } catch (signupError) {
      setError('Could not create account. Please try again.');
      console.error('Sign up failed:', signupError);
    }
  };

  const handleGoogleSignUp = async () => {
    try {
      await signInWithGoogle();
      router.push('/createAccount');
    } catch (signupError) {
      setError('Google signup failed. Please try again.');
      console.error('Google signup failed:', signupError);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Sign Up</h1>
        <p className={styles.subtitle}>Create your account and start planning meals.</p>
        {error && <p className={styles.statusError}>{error}</p>}
        <form onSubmit={handleSignUp}>
          <div className={styles.field}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
          <button type="submit" className={styles.primaryBtn}>Create Account</button>
          <button type="button" onClick={handleGoogleSignUp} className={styles.secondaryBtn}>
            <div className="flex justify-center items-center">
              <GoogleIcon fontSize="small" style={{ color: '#4285F4' }} />
              <span style={{ marginLeft: '10px' }}>Sign Up with Google</span>
            </div>
          </button>
        </form>
        <p style={{ marginTop: '12px', textAlign: 'center' }}>
          Already have an account? <Link href="/login" style={{ color: 'var(--brand-strong)', fontWeight: 700 }}>Log in</Link>
        </p>
      </div>
    </div>
  );
};

export default SignUpPage;
