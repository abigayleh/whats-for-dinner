'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../AuthContext';
import { Resend } from 'resend';
import styles from '../auth/styles.module.scss';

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
      router.push('/');
    } catch (profileError) {
      const err = profileError as { message?: string };
      setError(err?.message || 'Could not save your profile. Please try again.');
    } finally {
      setIsSaving(false);
      sendOnboardingEmail();
    }
  };

const resend = new Resend('re_iEs4gHY6_Ee4Tvk9XXqF1z7qtVkBBFkbz');
const sendOnboardingEmail = async () => {
  await resend.emails.send({
    from: 'onboarding@resend.dev',
    to: user.email || '',
    subject: "Welcome to What's for Dinner!",
    html: `
      <h1 style="color:#2c3e50;">Welcome to What's for Dinner! 🍽️</h1>

      <p>Hi there,</p>

      <p>
      Thank you for joining <strong>What's for Dinner!</strong>
      </p>

      <p>
      This app was created from a genuine love of cooking, sharing meals,
      and spending time around the table with family and friends.
      </p>

      <p>We hope this app helps you:</p>

      <ul>
        <li>Plan delicious meals together</li>
        <li>Discover and organize favorite recipes</li>
        <li>Share recipes with the people you love</li>
        <li>Create more meaningful family dinners</li>
      </ul>

      <p>
      Enjoy cooking, eating, and sharing meals together ❤️
      </p>

      <p>
      — The What's for Dinner Team
      </p>
    `,
  });
};

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Welcome to Fork Yeah</h1>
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
