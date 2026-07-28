import type { Metadata } from 'next';
import Link from 'next/link';
import { siteDescription, siteName, siteUrl } from './lib/siteConfig';
import styles from './landing.module.scss';

export const metadata: Metadata = {
  title: siteName,
  description: siteDescription,
  alternates: { canonical: '/' },
};

const FEATURES = [
  {
    title: 'Recipe box',
    body: 'Add your own recipes or save ones from the web. Organize them into folders, keep Favorites and Want to Try lists, add star ratings and notes.',
  },
  {
    title: 'Fork any recipe',
    body: 'Turn a web recipe into your own fully editable copy and tweak it however you like.',
  },
  {
    title: 'Quick import',
    body: 'Start a recipe from a link or a photo, then review and adjust before saving.',
  },
  {
    title: 'Meal planner',
    body: 'Pick recipes into a plan for the week.',
  },
  {
    title: 'Smart grocery lists',
    body: 'Auto-build a list from your recipes, drag to reorder, and use Auto sort to group items by grocery-store section for a faster shop. Quick-add your regulars, and check items off as you go.',
  },
  {
    title: 'Family sharing',
    body: 'Invite your household; recipes, folders, and grocery lists are shared across the whole family in real time.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: siteName,
  description: siteDescription,
  url: siteUrl,
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'Any',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

export default function LandingPage() {
  return (
    <main className={styles.landing}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className={styles.hero}>
        <p className={styles.eyebrow}>The family meal planner</p>
        <h1 className={styles.title}>What&apos;s for dinner?</h1>
        <p className={styles.lede}>{siteDescription}</p>
        <div className={styles.actions}>
          <Link href="/signup" className={styles.primaryAction}>
            Create your account
          </Link>
          <Link href="/browse" className={styles.secondaryAction}>
            Browse recipes
          </Link>
        </div>
        <p className={styles.actionNote}>
          Create your account and start planning meals.
        </p>
      </section>

      <section className={styles.features} aria-labelledby="features-heading">
        <h2 id="features-heading" className={styles.featuresHeading}>
          Everything for the week&apos;s meals, in one place
        </h2>
        <ul className={styles.featureList}>
          {FEATURES.map(({ title, body }) => (
            <li key={title} className={styles.feature}>
              <h3 className={styles.featureTitle}>{title}</h3>
              <p className={styles.featureBody}>{body}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
