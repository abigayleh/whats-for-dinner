// Canonical/OG URLs need an absolute origin. Set NEXT_PUBLIC_APP_URL to the production
// domain in Netlify — the localhost fallback only makes sense for local builds.
export const siteUrl = (
  process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
).replace(/\/$/, '');

export const siteName = "What's for Dinner?";

export const siteDescription =
  'Save recipes, plan your week, and build grocery lists your family shares.';

// Routes crawlers should see. Everything else is signed-in app surface (see app/robots.ts).
export const publicRoutes = ['/', '/browse', '/login', '/signup'] as const;