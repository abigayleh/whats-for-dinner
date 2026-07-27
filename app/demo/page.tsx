'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../lib/demo';
import styles from '../auth/styles.module.scss';

// Auto-login landing page: share the /demo link and visitors drop straight into
// the pre-seeded demo account. Firebase replaces any current session, so it also
// works for someone already signed into their own account.
export default function DemoPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  // StrictMode double-invokes effects in dev; guard so we sign in once.
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    signInWithEmailAndPassword(auth, DEMO_EMAIL, DEMO_PASSWORD)
      .then(() => router.replace('/savedRecipes'))
      .catch((error) => {
        console.error('Demo sign-in failed:', error);
        setFailed(true);
      });
  }, [router]);

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>What&apos;s for Dinner</h1>
        {failed ? (
          <p className={styles.statusError}>
            Could not open the demo right now. Please try again in a moment.
          </p>
        ) : (
          <p className={styles.subtitle}>Loading the demo…</p>
        )}
      </div>
    </div>
  );
}
