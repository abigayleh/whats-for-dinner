// Shared demo-account constants. The credentials are intentionally public — the
// /demo page signs in with them in the browser, so they can't be secret; that's
// inherent to any auto-login demo link. Override per environment via env vars;
// the fallbacks match scripts/seedDemo.mjs so the seeded account and the login
// page always agree.
export const DEMO_EMAIL = (process.env.NEXT_PUBLIC_DEMO_EMAIL || 'demo@forkyeah.app').trim().toLowerCase();
export const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD || 'demo-forkyeah-2026';

// Used server-side to short-circuit real-world side effects (emails, invites) for
// the demo user. Compares the verified-token email, not a client-supplied value.
export const isDemoEmail = (email?: string | null) =>
  Boolean(email) && String(email).trim().toLowerCase() === DEMO_EMAIL;
