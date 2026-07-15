import { describe, expect, it, vi } from 'vitest';

// Hostnames must not depend on the network here; every literal below is judged
// without a resolver anyway, and the one name that needs it gets a fixed answer.
vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async (hostname: string) =>
    hostname === 'internal.example.com'
      ? [{ address: '10.0.0.9', family: 4 }]
      : [{ address: '93.184.216.34', family: 4 }]
  ),
}));

const { checkPublicUrl } = await import('../app/lib/safeUrl');

const blocked = async (url: unknown) => (await checkPublicUrl(url)).ok === false;
const allowed = async (url: unknown) => (await checkPublicUrl(url)).ok === true;

describe('checkPublicUrl', () => {
  it('blocks the cloud metadata endpoints', async () => {
    expect(await blocked('http://169.254.169.254/latest/meta-data/')).toBe(true);
    expect(await blocked('http://metadata.google.internal/')).toBe(true);
    expect(await blocked('http://169.254.170.2/')).toBe(true);
  });

  it('blocks loopback and the private ranges', async () => {
    for (const url of [
      'http://127.0.0.1:8080/',
      'http://localhost/',
      'http://10.0.0.5/',
      'http://172.16.4.4/',
      'http://172.31.255.255/',
      'http://192.168.1.1/',
      'http://100.64.0.1/',
      'http://0.0.0.0/',
      'http://198.18.0.1/',
    ]) {
      expect(await blocked(url), url).toBe(true);
    }
  });

  // WHATWG URL rewrites ::ffff:127.0.0.1 to ::ffff:7f00:1, so a text match on the
  // dotted form silently allows it. This is the case that caught us out.
  it('blocks IPv6 loopback, mapped IPv4, and link-local in every notation', async () => {
    for (const url of [
      'http://[::1]/',
      'http://[::]/',
      'http://[::ffff:127.0.0.1]/',
      'http://[::ffff:7f00:1]/',
      'http://[::ffff:10.0.0.1]/',
      'http://[::ffff:192.168.0.1]/',
      'http://[fe80::1]/',
      'http://[fc00::1]/',
      'http://[fd12:3456::1]/',
    ]) {
      expect(await blocked(url), url).toBe(true);
    }
  });

  it('blocks non-http schemes', async () => {
    expect(await blocked('file:///etc/passwd')).toBe(true);
    expect(await blocked('gopher://evil/')).toBe(true);
    expect(await blocked('ftp://evil/')).toBe(true);
    expect(await blocked('data:text/html,hi')).toBe(true);
  });

  it('blocks internal-looking suffixes', async () => {
    expect(await blocked('http://printer.local/')).toBe(true);
    expect(await blocked('http://db.internal/')).toBe(true);
  });

  // A trailing dot is a legal FQDN and survives URL parsing.
  it('blocks a trailing-dot FQDN', async () => {
    expect(await blocked('http://metadata.google.internal./')).toBe(true);
    expect(await blocked('http://localhost./')).toBe(true);
  });

  // Every IPv6 form that smuggles a v4 address must be judged on that address.
  it('blocks IPv4 embedded in IPv6 by any encoding', async () => {
    for (const url of [
      'http://[::127.0.0.1]/', // IPv4-compatible
      'http://[::ffff:0:127.0.0.1]/', // IPv4-translated
      'http://[2002:7f00:1::]/', // 6to4 wrapping 127.0.0.1
      'http://[2002:a00:1::]/', // 6to4 wrapping 10.0.0.1
      'http://[64:ff9b::7f00:1]/', // NAT64 wrapping 127.0.0.1
    ]) {
      expect(await blocked(url), url).toBe(true);
    }
  });

  // Numeric encodings all normalise through new URL() before we look.
  it('blocks alternate IP encodings', async () => {
    for (const url of [
      'http://2130706433/',
      'http://0177.0.0.1/',
      'http://127.1/',
      'http://0/',
      'http://expected.com@127.0.0.1/',
    ]) {
      expect(await blocked(url), url).toBe(true);
    }
  });

  it('blocks a public name that resolves to a private address', async () => {
    expect(await blocked('https://internal.example.com/recipe')).toBe(true);
  });

  it('rejects rather than guesses on junk input', async () => {
    expect(await blocked('not a url')).toBe(true);
    expect(await blocked('')).toBe(true);
    expect(await blocked(null)).toBe(true);
    expect(await blocked(undefined)).toBe(true);
  });

  it('still allows an ordinary public recipe url', async () => {
    expect(await allowed('https://example.com/recipes/soup')).toBe(true);
    expect(await allowed('http://example.com/recipes/soup?servings=4')).toBe(true);
    expect(await allowed('https://[2606:2800:220:1::248]/')).toBe(true);
  });
});
