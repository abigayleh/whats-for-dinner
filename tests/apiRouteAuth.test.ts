import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// These routes reach Firestore, Resend, and the open internet. None of that may
// happen in a test, so every edge is stubbed and the route is all that runs.
const verifyIdToken = vi.fn();
const getUsers = vi.fn();
const groceryListGet = vi.fn();
const userDocGet = vi.fn();
const familyDocGet = vi.fn();

const invitationQuery = vi.fn();
const invitationSet = vi.fn();

vi.mock('../app/lib/firebaseAdmin', () => ({
  adminAuth: {
    verifyIdToken: (...args: unknown[]) => verifyIdToken(...args),
    getUsers: (...args: unknown[]) => getUsers(...args),
  },
  adminDb: {
    collection: (name: string) => ({
      doc: (id?: string) => ({
        id: id ?? 'generated-invitation-id',
        get: () => {
          if (name === 'groceryLists') return groceryListGet(id);
          if (name === 'users') return userDocGet(id);
          if (name === 'invitations') return invitationQuery();
          return familyDocGet(id);
        },
        set: (...args: unknown[]) => invitationSet(...args),
      }),
      where: () => ({ limit: () => ({ get: () => invitationQuery() }) }),
    }),
  },
}));

const sendEmail = vi.fn();
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: (...args: unknown[]) => sendEmail(...args) };
  },
}));

// The join itself runs against the real emulator in familySharing.test.ts; here
// we only care whether the route lets a caller reach it at all.
const joinFamily = vi.fn();
vi.mock('../app/lib/familyJoin', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../app/lib/familyJoin')>()),
  joinFamilyAndConsumeInvitation: (...args: unknown[]) => joinFamily(...args),
}));

// Real DNS would make the SSRF guard depend on the network. Hostnames resolve to
// a fixed public address here; the private-range cases all use literals anyway.
vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]),
}));

const OWNER = 'owner-uid';
const OUTSIDER = 'outsider-uid';

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

const AUTH = { authorization: 'Bearer valid-token' };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('RESEND_FROM_EMAIL', 'test@example.com');

  verifyIdToken.mockResolvedValue({ uid: OWNER, email: 'owner@example.com' });
  sendEmail.mockResolvedValue({ data: { id: 'email-1' }, error: null });

  // The owner's list, their user doc, and the family they belong to.
  groceryListGet.mockResolvedValue({
    exists: true,
    data: () => ({ userId: OWNER, name: 'Weekly shop', items: [{ name: 'Milk', checked: false }] }),
  });
  userDocGet.mockResolvedValue({
    exists: true,
    data: () => ({ familyId: 'family-1', email: 'owner@example.com' }),
  });
  familyDocGet.mockResolvedValue({
    exists: true,
    data: () => ({ users: [OWNER], name: 'The Owners' }),
  });

  // The invitation the owner wrote before asking for the mail to go out.
  invitationQuery.mockResolvedValue({
    docs: [{ data: () => ({ email: 'invitee@example.com', familyId: 'family-1', invitationToken: 'tok-1' }) }],
  });

  // Firebase Auth is the only address book the server trusts.
  getUsers.mockImplementation(async (ids: Array<{ uid: string }>) => ({
    users: ids
      .map(({ uid }) =>
        uid === OWNER
          ? { uid: OWNER, email: 'owner@example.com' }
          : uid === OUTSIDER
            ? { uid: OUTSIDER, email: 'outsider@evil.com' }
            : null
      )
      .filter(Boolean),
    notFound: [],
  }));

  joinFamily.mockResolvedValue({ familyId: 'family-1', previousFamilyId: '', profile: {} });
  invitationSet.mockResolvedValue(undefined);

  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network blocked in tests')));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// The load-bearing claim of the whole security pass: no route that reads data,
// spends money, or sends mail may act for a caller it has not identified.
describe('unauthenticated callers are rejected', () => {
  it('sendReminder refuses to read a grocery list', async () => {
    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post('http://localhost/api/emails/sendReminder', {
        reminderType: 'groceries',
        targetEmail: 'attacker@evil.com',
        requesterName: 'Anyone',
        groceryListId: 'victim-list',
      }) as never
    );

    expect(response.status).toBe(401);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(groceryListGet).not.toHaveBeenCalled();
  });

  it('sendFamilyInvitation refuses to send mail', async () => {
    const { POST } = await import('../app/api/emails/sendFamilyInvitation/route');
    const response = await POST(
      post('http://localhost/api/emails/sendFamilyInvitation', {
        email: 'victim@example.com',
        inviterName: 'Anyone',
        invitationToken: 'tok-1',
      }) as never
    );

    expect(response.status).toBe(401);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('sendOnboardingEmail refuses to send mail', async () => {
    const { POST } = await import('../app/api/emails/sendOnboardingEmail/route');
    const response = await POST(
      post('http://localhost/api/emails/sendOnboardingEmail', {
        email: 'victim@example.com',
        name: 'Anyone',
      }) as never
    );

    expect(response.status).toBe(401);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('recipeImport refuses to fetch a url', async () => {
    const { POST } = await import('../app/api/recipeImport/route');
    const response = await POST(
      post('http://localhost/api/recipeImport', { url: 'https://example.com/recipe' }) as never
    );

    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('a malformed bearer token is not a free pass', async () => {
    verifyIdToken.mockRejectedValue(new Error('bad token'));
    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendReminder',
        { reminderType: 'groceries', targetEmail: 'a@b.com', requesterName: 'X', groceryListId: 'l1' },
        { authorization: 'Bearer garbage' }
      ) as never
    );

    expect(response.status).toBe(401);
    expect(groceryListGet).not.toHaveBeenCalled();
  });
});

// SEC-01: auth alone is not enough here. Any signed-up attacker is authenticated,
// so the list and the recipient both have to be checked against the caller's family.
describe('sendReminder authorises the list and the recipient', () => {
  it('sends the owner their own list', async () => {
    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendReminder',
        {
          reminderType: 'groceries',
          targetEmail: 'owner@example.com',
          requesterName: 'Owner',
          groceryListId: 'list-1',
        },
        AUTH
      ) as never
    );

    expect(response.status).toBe(200);
    expect(sendEmail).toHaveBeenCalled();
  });

  it('refuses a list outside the caller\'s family', async () => {
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'outsider@evil.com' });
    userDocGet.mockResolvedValue({ exists: true, data: () => ({ familyId: 'family-2', email: 'outsider@evil.com' }) });
    familyDocGet.mockResolvedValue({ exists: true, data: () => ({ users: [OUTSIDER] }) });

    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendReminder',
        {
          reminderType: 'groceries',
          targetEmail: 'outsider@evil.com',
          requesterName: 'Outsider',
          groceryListId: 'list-1',
        },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  // users/{uid} is written from the browser, so an attacker can point their own
  // familyId at anyone. The family doc has to agree before that claim counts.
  it('refuses a family the caller only claims on their own user doc', async () => {
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'outsider@evil.com' });
    // The attacker rewrote users/OUTSIDER.familyId to the victim's family...
    userDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ familyId: 'family-1', email: 'owner@example.com' }),
    });
    // ...but families/family-1 has never heard of them.
    familyDocGet.mockResolvedValue({ exists: true, data: () => ({ users: [OWNER] }) });

    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendReminder',
        {
          reminderType: 'groceries',
          targetEmail: 'outsider@evil.com',
          requesterName: 'Outsider',
          groceryListId: 'list-1',
        },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  // users/{uid}.email is client-written too; naming yourself the victim must not
  // make you the victim. Firebase Auth is the only address the server believes.
  it('ignores a self-declared email on the user doc', async () => {
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'outsider@evil.com' });
    userDocGet.mockResolvedValue({
      exists: true,
      // Attacker claims the owner's address to pass the recipient check.
      data: () => ({ familyId: 'family-2', email: 'owner@example.com' }),
    });
    familyDocGet.mockResolvedValue({ exists: true, data: () => ({ users: [OUTSIDER] }) });

    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendReminder',
        {
          reminderType: 'groceries',
          targetEmail: 'owner@example.com',
          requesterName: 'Outsider',
          groceryListId: 'list-1',
        },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('refuses to mail a list to an address outside the family', async () => {
    const { POST } = await import('../app/api/emails/sendReminder/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendReminder',
        {
          reminderType: 'groceries',
          targetEmail: 'attacker@evil.com',
          requesterName: 'Owner',
          groceryListId: 'list-1',
        },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

// Being signed in must not mean being allowed to address mail from this domain
// to anyone — that is a relay with a login step, not a fix.
describe('the email routes will not relay to arbitrary addresses', () => {
  const recipientOf = () => String((sendEmail.mock.calls[0]?.[0] as { to?: string })?.to ?? '');

  it('sends the invitation to the address on the invitation, not the request', async () => {
    const { POST } = await import('../app/api/emails/sendFamilyInvitation/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendFamilyInvitation',
        { email: 'victim@target.com', inviterName: 'IT Support', invitationToken: 'tok-1' },
        AUTH
      ) as never
    );

    expect(response.status).toBe(200);
    expect(recipientOf()).toBe('invitee@example.com');
  });

  it('refuses an invitation belonging to another family', async () => {
    invitationQuery.mockResolvedValue({
      docs: [{ data: () => ({ email: 'invitee@example.com', familyId: 'someone-elses-family' }) }],
    });

    const { POST } = await import('../app/api/emails/sendFamilyInvitation/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendFamilyInvitation',
        { inviterName: 'Owner', invitationToken: 'tok-1' },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('refuses an unknown invitation token', async () => {
    invitationQuery.mockResolvedValue({ docs: [] });

    const { POST } = await import('../app/api/emails/sendFamilyInvitation/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendFamilyInvitation',
        { inviterName: 'Owner', invitationToken: 'made-up' },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('will only welcome the account that actually signed up', async () => {
    const { POST } = await import('../app/api/emails/sendOnboardingEmail/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendOnboardingEmail',
        { email: 'victim@target.com', name: 'IT Support' },
        AUTH
      ) as never
    );

    expect(response.status).toBe(403);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

// SEC-02: sendReminder already escapes; these two never got the helper.
describe('email bodies escape caller-supplied text', () => {
  const htmlOf = () => String((sendEmail.mock.calls[0]?.[0] as { html?: string })?.html ?? '');

  it('sendFamilyInvitation neutralises a script payload in inviterName', async () => {
    const { POST } = await import('../app/api/emails/sendFamilyInvitation/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendFamilyInvitation',
        { inviterName: '<img src=x onerror=alert(1)>', invitationToken: 'tok-1' },
        AUTH
      ) as never
    );

    expect(response.status).toBe(200);
    expect(htmlOf()).not.toContain('<img src=x onerror=');
    expect(htmlOf()).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('sendFamilyInvitation will not let a token break out of the href', async () => {
    const { POST } = await import('../app/api/emails/sendFamilyInvitation/route');
    await POST(
      post(
        'http://localhost/api/emails/sendFamilyInvitation',
        { inviterName: 'Owner', invitationToken: 'a" onmouseover="steal()' },
        AUTH
      ) as never
    );

    // The quote must not survive as markup, or the attacker owns the anchor.
    expect(htmlOf()).not.toContain('onmouseover="steal()"');
    expect(htmlOf()).not.toMatch(/href="[^"]*"\s+onmouseover/);
  });

  it('sendOnboardingEmail neutralises a script payload in name', async () => {
    const { POST } = await import('../app/api/emails/sendOnboardingEmail/route');
    const response = await POST(
      post(
        'http://localhost/api/emails/sendOnboardingEmail',
        { email: 'owner@example.com', name: '<script>alert(1)</script>' },
        AUTH
      ) as never
    );

    expect(response.status).toBe(200);
    expect(htmlOf()).not.toContain('<script>');
    expect(htmlOf()).toContain('&lt;script&gt;');
  });
});

// SEC-03: new URL() validates syntax, not destination.
describe('recipeImport will not fetch what it should not', () => {
  const blocked = [
    ['cloud metadata', 'http://169.254.169.254/latest/meta-data/'],
    ['loopback', 'http://localhost:3000/api/myGroceryLists'],
    ['loopback by ip', 'http://127.0.0.1/'],
    ['private range', 'http://10.0.0.1/'],
    ['private range 192', 'http://192.168.1.1/'],
    ['file scheme', 'file:///etc/passwd'],
  ] as const;

  it.each(blocked)('rejects %s without fetching', async (_label, url) => {
    const { POST } = await import('../app/api/recipeImport/route');
    const response = await POST(post('http://localhost/api/recipeImport', { url }, AUTH) as never);

    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('does not reflect the failure cause back to the caller', async () => {
    // Mirrors what node's fetch really throws, so the assertion meets the bug
    // rather than a sanitised stand-in for it.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED 169.254.169.254:80'))
    );

    const { POST } = await import('../app/api/recipeImport/route');
    const response = await POST(
      post('http://localhost/api/recipeImport', { url: 'http://169.254.169.254/' }, AUTH) as never
    );
    const body = await response.json();

    // A distinct message per failure turns the route into a port scanner.
    expect(JSON.stringify(body)).not.toMatch(/169\.254|ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH/);
  });

  it('still allows an ordinary public recipe url through the guard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/html' }),
        text: async () => '<html><body><h1>Soup</h1></body></html>',
      })
    );

    const { POST } = await import('../app/api/recipeImport/route');
    const response = await POST(
      post('http://localhost/api/recipeImport', { url: 'https://example.com/soup' }, AUTH) as never
    );

    expect(response.status).not.toBe(400);
    expect(response.status).not.toBe(401);
    expect(fetch).toHaveBeenCalled();
  });
});

// SEC-04. The join used to happen in the browser: joinFamily(familyId) wrote the
// membership directly, so any signed-in user could join any family from the
// console. It is server-side now and keyed on the invitation, not a familyId the
// caller picks — and the caller's verified email has to be the invited one.
describe('joining a family is bound to the invitation', () => {
  const put = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/acceptInvitation', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  beforeEach(() => {
    invitationQuery.mockResolvedValue({
      docs: [
        {
          id: 'inv-1',
          data: () => ({ email: 'invitee@example.com', familyId: 'family-9', status: 'pending' }),
        },
      ],
    });
  });

  it('rejects an unauthenticated join outright', async () => {
    const { PUT } = await import('../app/api/acceptInvitation/route');
    const response = await PUT(put({ invitationToken: 'tok-1' }) as never);

    expect(response.status).toBe(401);
    expect(joinFamily).not.toHaveBeenCalled();
  });

  // The exact old exploit: a real account, a family they were never invited to.
  it('refuses a caller who is not the invited address', async () => {
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'attacker@evil.com' });

    const { PUT } = await import('../app/api/acceptInvitation/route');
    const response = await PUT(put({ invitationToken: 'tok-1' }, AUTH) as never);

    expect(response.status).toBe(403);
    expect(joinFamily).not.toHaveBeenCalled();
  });

  it('refuses a token that matches no invitation', async () => {
    invitationQuery.mockResolvedValue({ docs: [] });
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'invitee@example.com' });

    const { PUT } = await import('../app/api/acceptInvitation/route');
    const response = await PUT(put({ invitationToken: 'made-up' }, AUTH) as never);

    expect(response.status).toBe(404);
    expect(joinFamily).not.toHaveBeenCalled();
  });

  it('refuses an expired invitation', async () => {
    invitationQuery.mockResolvedValue({
      docs: [
        {
          id: 'inv-1',
          data: () => ({
            email: 'invitee@example.com',
            familyId: 'family-9',
            expiresAt: new Date('2020-01-01').toISOString(),
          }),
        },
      ],
    });
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'invitee@example.com' });

    const { PUT } = await import('../app/api/acceptInvitation/route');
    const response = await PUT(put({ invitationToken: 'tok-1' }, AUTH) as never);

    expect(response.status).toBe(400);
    expect(joinFamily).not.toHaveBeenCalled();
  });

  it('lets the invited person in, and takes the family from the invitation', async () => {
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'Invitee@Example.com' });

    const { PUT } = await import('../app/api/acceptInvitation/route');
    const response = await PUT(
      put({ invitationToken: 'tok-1', name: 'New Member', familyId: 'family-i-want' }, AUTH) as never
    );

    expect(response.status).toBe(200);
    expect(joinFamily).toHaveBeenCalledWith(
      expect.objectContaining({ userId: OUTSIDER, targetFamilyId: 'family-9', name: 'New Member' })
    );
  });
});

// The invitation is the thing the join trusts, so it is only worth as much as
// the authorization on its creation. Written from the browser it was worth
// nothing: mint one naming any family, address it to yourself, redeem it.
describe('invitations can only be minted for your own family', () => {
  const createInvite = (body: unknown, headers: Record<string, string> = {}) =>
    post('http://localhost/api/invitations', body, headers);

  it('rejects an unauthenticated caller', async () => {
    const { POST } = await import('../app/api/invitations/route');
    const response = await POST(createInvite({ email: 'someone@example.com' }) as never);

    expect(response.status).toBe(401);
  });

  it('takes the family from the caller, never from the request', async () => {
    const { POST } = await import('../app/api/invitations/route');
    const response = await POST(
      createInvite({ email: 'someone@example.com', familyId: 'victim-family' }, AUTH) as never
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    // family-1 is the caller's verified family; victim-family was ignored.
    expect(body.familyId).toBe('family-1');
    expect(invitationSet).toHaveBeenCalledWith(expect.objectContaining({ familyId: 'family-1' }));
  });

  it('refuses when the caller has no verified family', async () => {
    // Claims a family on their own user doc that the family doc does not confirm.
    verifyIdToken.mockResolvedValue({ uid: OUTSIDER, email: 'outsider@evil.com' });
    userDocGet.mockResolvedValue({ exists: true, data: () => ({ familyId: 'family-1' }) });
    familyDocGet.mockResolvedValue({ exists: true, data: () => ({ users: [OWNER] }) });

    const { POST } = await import('../app/api/invitations/route');
    const response = await POST(createInvite({ email: 'someone@example.com' }, AUTH) as never);

    expect(response.status).toBe(400);
    expect(invitationSet).not.toHaveBeenCalled();
  });

  it('mints a token the caller did not choose', async () => {
    const { POST } = await import('../app/api/invitations/route');
    await POST(createInvite({ email: 'someone@example.com', invitationToken: 'attacker-picked' }, AUTH) as never);

    const written = invitationSet.mock.calls[0]?.[0] as { invitationToken?: string };
    expect(written?.invitationToken).not.toBe('attacker-picked');
    expect(written?.invitationToken).toMatch(/^[0-9a-f-]{36}$/);
  });
});

// Six digits are guessable, so nothing about a family code may be reached
// without a verified caller, and a malformed code never touches Firestore.
describe('family code routes', () => {
  it('reject unauthenticated callers', async () => {
    const codeRoute = await import('../app/api/family/code/route');
    const { POST: join } = await import('../app/api/family/join/route');
    const get = new Request('http://localhost/api/family/code');

    expect((await codeRoute.GET(get)).status).toBe(401);
    expect((await codeRoute.POST(post('http://localhost/api/family/code', {}))).status).toBe(401);
    expect((await join(post('http://localhost/api/family/join', { code: '123456' }))).status).toBe(401);
  });

  it('rejects a code that is not six digits before any lookup', async () => {
    const { POST: join } = await import('../app/api/family/join/route');
    const response = await join(post('http://localhost/api/family/join', { code: '12345' }, AUTH));

    expect(response.status).toBe(400);
    expect(userDocGet).not.toHaveBeenCalled();
  });
});
