import { lookup } from 'node:dns/promises';

// new URL() proves a string is a URL, not that it points somewhere we should go.
// Everything here exists to answer the second question.

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata',
  'metadata.google.internal',
  'instance-data',
]);

type Range = { start: number; end: number };

const toInt = (ip: string) =>
  ip.split('.').reduce((total, octet) => total * 256 + Number(octet), 0);

const cidr = (base: string, bits: number): Range => {
  const size = 2 ** (32 - bits);
  const start = toInt(base);
  return { start, end: start + size - 1 };
};

// Loopback, link-local (which is where every cloud metadata service lives),
// the RFC1918 ranges, CGNAT, benchmarking, multicast, and reserved space.
const BLOCKED_V4: Range[] = [
  cidr('0.0.0.0', 8),
  cidr('10.0.0.0', 8),
  cidr('100.64.0.0', 10),
  cidr('127.0.0.0', 8),
  cidr('169.254.0.0', 16),
  cidr('172.16.0.0', 12),
  cidr('192.0.0.0', 24),
  cidr('192.168.0.0', 16),
  cidr('198.18.0.0', 15),
  cidr('224.0.0.0', 4),
  cidr('240.0.0.0', 4),
];

const isPrivateV4 = (ip: string) => {
  const value = toInt(ip);
  return BLOCKED_V4.some((range) => value >= range.start && value <= range.end);
};

// Expands any IPv6 form to its eight 16-bit groups. Matching on the text instead
// is how ::ffff:127.0.0.1 sneaks through: WHATWG URL rewrites it to ::ffff:7f00:1,
// so a dotted-quad pattern never fires.
const parseV6Groups = (raw: string): number[] | null => {
  let address = raw;

  const embeddedV4 = address.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (embeddedV4) {
    const octets = embeddedV4[1].split('.').map(Number);
    if (octets.some((octet) => Number.isNaN(octet) || octet < 0 || octet > 255)) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    address = `${address.slice(0, embeddedV4.index)}${high}:${low}`;
  }

  const halves = address.split('::');
  if (halves.length > 2) return null;

  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) return null;

  const parts = [...head, ...Array<string>(fill).fill('0'), ...tail];
  if (parts.length !== 8) return null;

  const groups = parts.map((part) => parseInt(part || '0', 16));
  return groups.some((group) => Number.isNaN(group) || group < 0 || group > 0xffff) ? null : groups;
};

const isPrivateV6 = (ip: string) => {
  const groups = parseV6Groups(ip.toLowerCase().split('%')[0]);
  if (!groups) return true; // Unparseable is not a reason to connect.

  const embeddedV4 = (high: number, low: number) =>
    `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;

  // ::/128 unspecified and ::1/128 loopback.
  if (groups.slice(0, 7).every((group) => group === 0) && groups[7] <= 1) return true;

  // Every way IPv6 can carry an IPv4 address gets judged on the address it
  // carries: ::ffff:0:0/96 mapped, ::/96 compatible, ::ffff:0:0:0/96 translated.
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return isPrivateV4(embeddedV4(groups[6], groups[7]));
  }
  if (groups.slice(0, 6).every((group) => group === 0)) {
    return isPrivateV4(embeddedV4(groups[6], groups[7]));
  }
  if (groups.slice(0, 4).every((group) => group === 0) && groups[4] === 0xffff && groups[5] === 0) {
    return isPrivateV4(embeddedV4(groups[6], groups[7]));
  }

  // 2002::/16 6to4 and 64:ff9b::/96 NAT64 both wrap a v4 address mid-address.
  if (groups[0] === 0x2002) return isPrivateV4(embeddedV4(groups[1], groups[2]));
  if (groups[0] === 0x0064 && groups[1] === 0xff9b) {
    return isPrivateV4(embeddedV4(groups[6], groups[7]));
  }

  if ((groups[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((groups[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
  return false;
};

const isPrivateAddress = (ip: string, family: number) =>
  family === 6 ? isPrivateV6(ip) : isPrivateV4(ip);

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

// One message for every network-layer refusal. Distinct errors per cause are
// what turn a fetcher into someone else's port scanner.
export class BlockedUrlError extends Error {
  constructor() {
    super('That link could not be imported.');
    this.name = 'BlockedUrlError';
  }
}

// Rejects on anything it cannot positively confirm is public — an unresolvable
// host fails closed rather than being handed to fetch to find out.
export async function checkPublicUrl(raw: unknown): Promise<UrlCheck> {
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, reason: 'missing url' };

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: 'unparseable url' };
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol)) return { ok: false, reason: 'unsupported scheme' };

  // A trailing dot is a legal FQDN and survives URL parsing, so "metadata.
  // google.internal." would slip past a blocklist matched on the bare name.
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!hostname) return { ok: false, reason: 'no host' };
  if (BLOCKED_HOSTNAMES.has(hostname)) return { ok: false, reason: 'blocked host' };
  if (hostname.endsWith('.local') || hostname.endsWith('.internal') || hostname.endsWith('.localhost')) {
    return { ok: false, reason: 'blocked host' };
  }

  // A literal needs no resolver; a name does, and every address it answers with
  // has to be public or a round-robin could smuggle one private hop through.
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return isPrivateV4(hostname) ? { ok: false, reason: 'private address' } : { ok: true, url };
  }
  if (hostname.includes(':')) {
    return isPrivateV6(hostname) ? { ok: false, reason: 'private address' } : { ok: true, url };
  }

  try {
    const resolved = await lookup(hostname, { all: true });
    if (!resolved.length) return { ok: false, reason: 'unresolvable host' };
    if (resolved.some((entry) => isPrivateAddress(entry.address, entry.family))) {
      return { ok: false, reason: 'private address' };
    }
  } catch {
    return { ok: false, reason: 'unresolvable host' };
  }

  return { ok: true, url };
}

const readCapped = async (response: Response): Promise<string> => {
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared && declared > MAX_BYTES) throw new BlockedUrlError();

  // A declared length is a claim, not a promise; stream when we can so a lying
  // or absent header cannot pull an unbounded body into memory.
  if (!response.body) return (await response.text()).slice(0, MAX_BYTES);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value?.byteLength ?? 0;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new BlockedUrlError();
    }
    text += decoder.decode(value, { stream: true });
  }

  return text + decoder.decode();
};

// fetch follows redirects on its own, which would let a public URL bounce us to
// a private one behind the check. Every hop is resolved and re-validated here.
export async function fetchPublicText(raw: string, accept: string): Promise<string> {
  let target = raw;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const check = await checkPublicUrl(target);
    if (!check.ok) throw new BlockedUrlError();

    const controller = new AbortController();
    // The deadline has to cover the body too. Clearing it once headers land
    // leaves a host free to send one byte and trickle forever.
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      let response: Response;
      try {
        response = await fetch(check.url.toString(), {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ForkYeahRecipeImporter/1.0)', Accept: accept },
          cache: 'no-store',
          redirect: 'manual',
          signal: controller.signal,
        });
      } catch {
        throw new BlockedUrlError();
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) throw new BlockedUrlError();
        target = new URL(location, check.url).toString();
        continue;
      }

      if (!response.ok) throw new BlockedUrlError();

      try {
        return await readCapped(response);
      } catch (error) {
        throw error instanceof BlockedUrlError ? error : new BlockedUrlError();
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new BlockedUrlError();
}
