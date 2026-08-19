import * as Sentry from '@sentry/nextjs';

// Nearly every failure in this app is caught and only logged, so Sentry would
// otherwise see nothing. No-op until a DSN is configured.
export const captureError = (error: unknown, context?: Record<string, unknown>) =>
  Sentry.captureException(error, context ? { extra: context } : undefined);
