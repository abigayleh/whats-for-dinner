import { describe, expect, it } from 'vitest';
import { DEMO_EMAIL, isDemoEmail } from '@/app/lib/demo';

describe('isDemoEmail', () => {
  it('matches the demo email case- and whitespace-insensitively', () => {
    expect(isDemoEmail(DEMO_EMAIL)).toBe(true);
    expect(isDemoEmail(DEMO_EMAIL.toUpperCase())).toBe(true);
    expect(isDemoEmail(`  ${DEMO_EMAIL}  `)).toBe(true);
  });

  it('rejects any other address and empty input', () => {
    expect(isDemoEmail('someone@example.com')).toBe(false);
    expect(isDemoEmail('')).toBe(false);
    expect(isDemoEmail(null)).toBe(false);
    expect(isDemoEmail(undefined)).toBe(false);
  });
});
