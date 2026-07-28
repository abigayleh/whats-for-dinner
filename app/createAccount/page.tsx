'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../AuthContext';
import styles from '../auth/styles.module.scss';
import { authedFetch } from '../utils/authedFetch';

const CreateAccountPage = () => {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { user, createUserProfile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.replace('/signup');
    }
  }, [user, router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }

    try {
      setIsSaving(true);
      await createUserProfile(name);
      await sendOnboardingEmail(name);
      router.push('/browse');
    } catch (profileError) {
      const err = profileError as { message?: string };
      setError(err?.message || 'Could not save your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

const sendOnboardingEmail = async (name: string) => {
  try {
    const response = await authedFetch('/api/emails/sendOnboardingEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, name }),
    });

    if (!response.ok) {
      console.error('Email sending failed:', await response.text());
    }
  } catch (error) {
    console.error('Error sending onboarding email:', error);
  }
};

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Welcome to What&apos;s for Dinner!</h1>
        <p className={styles.subtitle}>Tell us your name to finish setting up your account.</p>
        {error && <p className={styles.statusError}>{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
              required
            />
          </div>
          <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Continue'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateAccountPage;
