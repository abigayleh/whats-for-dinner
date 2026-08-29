import type { Metadata } from 'next';

import { siteName } from '../lib/siteConfig';
import styles from '../auth/styles.module.scss';
import SupportForm from './SupportForm';

// Reachable by link only: no menu entry, and deliberately absent from
// publicRoutes so it stays out of the sitemap.
export const metadata: Metadata = {
  title: 'Support',
  description: `Get help with ${siteName}.`,
  robots: { index: false, follow: false },
};

export default function SupportPage() {
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Support</h1>
        <p className={styles.subtitle}>
          Questions, problems, or feedback about {siteName}? Send a message and we&apos;ll reply by email.
        </p>
        <SupportForm />
      </div>
    </div>
  );
}
