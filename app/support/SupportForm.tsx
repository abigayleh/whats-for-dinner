'use client';

import React, { useState } from 'react';

import authStyles from '../auth/styles.module.scss';
import styles from './styles.module.scss';

const MAX_MESSAGE = 5000;

export default function SupportForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  // Honeypot: hidden from people, filled in by naive bots.
  const [company, setCompany] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSending) return;

    setError('');
    setIsSending(true);

    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), message: message.trim(), company }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'Could not send your message. Please try again.');

      setSentTo(email.trim());
    } catch (requestError) {
      const sendError = requestError as { message?: string };
      setError(sendError?.message || 'Could not send your message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  // A confirmation has to outlast a toast here: whoever sent this is signed out
  // and has no other record that it went anywhere.
  if (sentTo) {
    return (
      <p className={authStyles.statusSuccess} role="status">
        Thanks — your message is on its way. We&apos;ll reply to {sentTo}.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className={authStyles.statusError}>{error}</p>}

      <div className={authStyles.field}>
        <label htmlFor="support-email">Your email</label>
        <input
          type="email"
          id="support-email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          maxLength={254}
          required
        />
      </div>

      <div className={authStyles.field}>
        <label htmlFor="support-message">How can we help?</label>
        <textarea
          id="support-message"
          rows={6}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={MAX_MESSAGE}
          required
        />
      </div>

      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor="support-company">Company</label>
        <input
          type="text"
          id="support-company"
          name="company"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <button type="submit" className={authStyles.primaryBtn} disabled={isSending}>
        {isSending ? 'Sending...' : 'Send message'}
      </button>
    </form>
  );
}
