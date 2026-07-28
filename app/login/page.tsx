'use client';

import React, { useState } from 'react';
import { useAuth } from "../AuthContext"
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import GoogleAuthButton from '../components/GoogleAuthButton';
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
      router.push('/browse');
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
      router.push('/browse');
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
          <GoogleAuthButton onClick={handleGoogleLogin} label="Log In with Google" />
        </form>
        <p className={styles.authFooterText}>
          Need an account? <Link href="/signup" className={styles.brandLink}>Sign up</Link>
        </p>
        <p className={styles.authFooterText}>
          <Link href="/forgotPassword" className={styles.brandLink}>Forgot password?</Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
