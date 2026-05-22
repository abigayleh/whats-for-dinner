// /app/login/page.tsx
'use client'; // This directive is required if you're using client-side features like hooks

import React, { useState } from 'react';
import { useAuth } from "../AuthContext"
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import GoogleIcon from '@mui/icons-material/Google';
import styles from '../auth/styles.module.scss';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const router = useRouter();

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signInWithEmail(email, password);
      router.push('/'); // Redirect on success
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
      router.push('/');
    } catch (error) {
      console.error('Google login failed:', error);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Log In</h1>
        <p className={styles.subtitle}>Get back to your saved recipes and meal plans.</p>
        <form onSubmit={handleEmailLogin}>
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
          <div className={styles.field}>
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className={styles.primaryBtn}>
            Log In
          </button>
          <button
            type="button"
            onClick={handleGoogleLogin}
            className={styles.secondaryBtn}
          >
            <div className="flex justify-center items-center">
              <GoogleIcon fontSize="small" style={{ color: '#4285F4' }} />
              <span style={{ marginLeft: "10px" }}>Log In with Google</span>
            </div>
          </button>
        </form>
        <p style={{ marginTop: '12px', textAlign: 'center' }}>
          Need an account? <Link href="/signup" style={{ color: 'var(--brand-strong)', fontWeight: 700 }}>Sign up</Link>
        </p>
        <p style={{ marginTop: '8px', textAlign: 'center' }}>
          <Link href="/forgotPassword" style={{ color: 'var(--brand-strong)', fontWeight: 700 }}>Forgot password?</Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
