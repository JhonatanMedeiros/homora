import type { InjectOptions } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { createApp } from '../../app.js';
import {
  createTestAuth,
  createTestSession,
  TEST_EMAIL,
  TEST_PASSWORD,
} from '../../test-support/test-auth.js';

const ORIGIN = 'http://localhost:5173';
const NEW_PASSWORD = 'another-password-1';

async function setup(sessionOnly = false) {
  const database = createDatabase(':memory:');
  const { auth, cookie } = sessionOnly ? createTestSession() : await createTestAuth(database.db);
  const app = createApp(database.db, 5173, auth);
  const call = (
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    payload?: InjectOptions['payload'],
    headers?: Record<string, string>,
  ) =>
    app.inject({
      method,
      url,
      payload,
      headers: { origin: ORIGIN, ...(headers ?? { cookie }) },
    });
  return { database, auth, app, cookie, call };
}

let open: Awaited<ReturnType<typeof setup>> | undefined;
afterEach(async () => {
  await open?.app.close();
  open?.database.close();
  open = undefined;
});

describe('account and activity API', () => {
  it('requires a session', async () => {
    open = await setup(true);
    const app = open;
    await Promise.all(
      (
        [
          ['GET', '/api/account'],
          ['GET', '/api/account/identity'],
          ['GET', '/api/account/sessions'],
          ['GET', '/api/activity'],
        ] as const
      ).map(async ([method, url]) => {
        expect((await app.call(method, url, undefined, {})).statusCode).toBe(401);
      }),
    );
  });

  it('names the installation and account for what a browser keeps locally', async () => {
    open = await setup();
    const identity = (await open.call('GET', '/api/account/identity')).json();
    expect(identity).toEqual({
      installationId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      accountId: expect.any(String),
    });
    expect((await open.call('GET', '/api/account/identity')).json()).toEqual(identity);
    const other = await setup();
    const elsewhere = (await other.call('GET', '/api/account/identity')).json();
    await other.app.close();
    other.database.close();
    expect(elsewhere.installationId).not.toBe(identity.installationId);
    expect(JSON.stringify(identity)).not.toContain(TEST_EMAIL);
  });

  it('shows and renames the profile', async () => {
    open = await setup();
    expect((await open.call('GET', '/api/account')).json()).toEqual({
      name: 'Administrator',
      email: TEST_EMAIL,
      twoFactorEnabled: false,
    });
    expect((await open.call('PATCH', '/api/account', { name: '  Ana Lima ' })).json().name).toBe(
      'Ana Lima',
    );
    expect((await open.call('PATCH', '/api/account', { name: '' })).statusCode).toBe(400);
    expect((await open.call('PATCH', '/api/account', { email: 'x@y.test' })).statusCode).toBe(400);
  });

  it('lists sessions without tokens and ends another one', async () => {
    open = await setup();
    const other = await open.auth.createSessionCookie(TEST_EMAIL, TEST_PASSWORD);
    const list = (await open.call('GET', '/api/account/sessions')).json();
    expect(list).toHaveLength(2);
    expect(list.filter((row: { current: boolean }) => row.current)).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain('token');
    const target = list.find((row: { current: boolean }) => !row.current);
    const own = list.find((row: { current: boolean }) => row.current);
    expect((await open.call('POST', `/api/account/sessions/${own.id}/revoke`)).statusCode).toBe(
      404,
    );
    expect((await open.call('POST', '/api/account/sessions/nope/revoke')).statusCode).toBe(404);
    expect((await open.call('POST', `/api/account/sessions/${target.id}/revoke`)).statusCode).toBe(
      200,
    );
    expect((await open.call('GET', '/api/account', undefined, { cookie: other })).statusCode).toBe(
      401,
    );
    expect((await open.call('GET', '/api/account')).statusCode).toBe(200);
  });

  it('changes the password, keeps this session and can end the others', async () => {
    open = await setup();
    const other = await open.auth.createSessionCookie(TEST_EMAIL, TEST_PASSWORD);
    const wrong = await open.call('POST', '/api/account/password', {
      currentPassword: 'not-the-password',
      newPassword: NEW_PASSWORD,
    });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().code).toBe('invalid-current-password');
    expect(
      (
        await open.call('POST', '/api/account/password', {
          currentPassword: TEST_PASSWORD,
          newPassword: 'short',
        })
      ).statusCode,
    ).toBe(400);
    const ok = await open.call('POST', '/api/account/password', {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(ok.statusCode).toBe(200);
    expect((await open.call('GET', '/api/account')).statusCode).toBe(200);
    expect((await open.call('GET', '/api/account', undefined, { cookie: other })).statusCode).toBe(
      401,
    );
    await expect(open.auth.createSessionCookie(TEST_EMAIL, TEST_PASSWORD)).rejects.toThrow(
      'Invalid email or password',
    );
    await expect(open.auth.createSessionCookie(TEST_EMAIL, NEW_PASSWORD)).resolves.toContain('=');
  });

  it('keeps other sessions when asked and throttles password guesses', async () => {
    open = await setup();
    const other = await open.auth.createSessionCookie(TEST_EMAIL, TEST_PASSWORD);
    await open.call('POST', '/api/account/password', {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
      revokeOthers: false,
    });
    expect((await open.call('GET', '/api/account', undefined, { cookie: other })).statusCode).toBe(
      200,
    );
    expect((await open.call('POST', '/api/account/sessions/revoke-others')).statusCode).toBe(200);
    expect((await open.call('GET', '/api/account', undefined, { cookie: other })).statusCode).toBe(
      401,
    );
    let last = 0;
    // Ten guesses are allowed; the eleventh verifies that the account-level limit trips.
    for (let i = 0; i < 11; i++)
      last = (
        await open.call('POST', '/api/account/password', {
          currentPassword: 'wrong-password',
          newPassword: NEW_PASSWORD,
        })
      ).statusCode;
    expect(last).toBe(429);
  });

  it('changes the sign-in e-mail only after the password, without ending sessions', async () => {
    open = await setup();
    const other = await open.auth.createSessionCookie(TEST_EMAIL, TEST_PASSWORD);
    const change = (payload: object) => open!.call('PATCH', '/api/account/email', payload);

    const wrong = await change({ email: 'ana@homora.test', currentPassword: 'not-the-password' });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().code).toBe('invalid-current-password');
    await Promise.all(
      ['not-an-email', '', 'a'.repeat(250) + '@x.test'].map(async (email) => {
        expect((await change({ email, currentPassword: TEST_PASSWORD })).json().code).toBe(
          'invalid-email',
        );
      }),
    );
    expect((await change({ email: TEST_EMAIL, currentPassword: TEST_PASSWORD })).json().code).toBe(
      'email-unchanged',
    );
    // Extra fields are rejected, so a name cannot ride along.
    expect(
      (await change({ email: 'x@y.test', currentPassword: TEST_PASSWORD, name: 'x' })).statusCode,
    ).toBe(400);

    const ok = await change({ email: '  Ana@Homora.Test ', currentPassword: TEST_PASSWORD });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({
      name: 'Administrator',
      email: 'ana@homora.test',
      twoFactorEnabled: false,
    });
    expect((await open.call('GET', '/api/account')).json().email).toBe('ana@homora.test');
    // Neither this session nor the other one ended.
    expect((await open.call('GET', '/api/account', undefined, { cookie: other })).statusCode).toBe(
      200,
    );
    // The new address signs in and the old one no longer does.
    await expect(
      open.auth.createSessionCookie('ana@homora.test', TEST_PASSWORD),
    ).resolves.toContain('=');
    await expect(open.auth.createSessionCookie(TEST_EMAIL, TEST_PASSWORD)).rejects.toThrow(
      'Invalid email or password',
    );
  });

  it('requires a session to change the e-mail and throttles password guesses', async () => {
    open = await setup(true);
    expect(
      (
        await open.call(
          'PATCH',
          '/api/account/email',
          { email: 'a@b.test', currentPassword: 'x' },
          {},
        )
      ).statusCode,
    ).toBe(401);
    await open.app.close();
    open.database.close();
    open = await setup();
    let last = 0;
    for (let i = 0; i < 11; i++)
      last = (
        await open.call('PATCH', '/api/account/email', {
          email: 'a@b.test',
          currentPassword: 'wrong-password',
        })
      ).statusCode;
    expect(last).toBe(429);
  });

  it('logs an e-mail change without writing the address', async () => {
    open = await setup();
    await open.call('PATCH', '/api/account/email', {
      email: 'private-address@homora.test',
      currentPassword: 'wrong-password',
    });
    await open.call('PATCH', '/api/account/email', {
      email: 'private-address@homora.test',
      currentPassword: TEST_PASSWORD,
    });
    const feed = (await open.call('GET', '/api/activity?kind=account')).json();
    const changes = feed.events.filter(
      (event: { action: string }) => event.action === 'email-change',
    );
    expect(changes.map((event: { outcome: string }) => event.outcome).sort()).toEqual([
      'failure',
      'success',
    ]);
    expect(JSON.stringify(feed)).not.toContain('private-address');
  });

  it('records the activity feed without the typed e-mail or password', async () => {
    open = await setup();
    const ua = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0 Safari/537.36' };
    const bad = await open.call(
      'POST',
      '/api/auth/sign-in/email',
      { email: 'typed-by-mistake@homora.test', password: 'hunter2-hunter2' },
      ua,
    );
    expect(bad.statusCode).toBe(401);
    const good = await open.call(
      'POST',
      '/api/auth/sign-in/email',
      { email: TEST_EMAIL, password: TEST_PASSWORD },
      ua,
    );
    expect(good.statusCode).toBe(200);
    await open.call('POST', '/api/account/password', {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    await open.call('POST', '/api/agents', { name: 'claude-desktop', scopes: ['services:read'] });
    const feed = (await open.call('GET', '/api/activity')).json();
    const raw = JSON.stringify(feed);
    expect(raw).not.toContain('typed-by-mistake');
    expect(raw).not.toContain('hunter2');
    const actions = feed.events.map((e: { action: string; outcome: string }) => [
      e.action,
      e.outcome,
    ]);
    expect(actions).toEqual([
      ['agent-issue', 'success'],
      ['password-change', 'success'],
      ['login', 'success'],
      ['login', 'failure'],
    ]);
    expect(feed.events[2].detail).toBe('Chrome · Linux');
    expect(feed.events[2].actor).toEqual({ type: 'user', name: 'Administrator' });
    expect(feed.events[3].actor.type).toBe('anonymous');
    expect(feed.events[3].detail).toBe('1');
    const failures = (await open.call('GET', '/api/activity?outcome=failure')).json();
    expect(failures.events).toHaveLength(1);
    const agents = (await open.call('GET', '/api/activity?kind=agent&limit=1')).json();
    expect(agents.events[0]).toMatchObject({ action: 'agent-issue', detail: 'claude-desktop' });
    const page = (await open.call('GET', '/api/activity?limit=2')).json();
    expect(page.nextBefore).toBe(page.events[1].id);
    expect((await open.call('GET', '/api/activity?kind=nope')).statusCode).toBe(400);
  });
  it('never leaks tokens or passwords into the activity feed', async () => {
    open = await setup();
    const issued = (
      await open.call('POST', '/api/agents', { name: 'ci-bot', scopes: ['services:read'] })
    ).json();
    const agentId = issued.id ?? issued.agent?.id;
    await open.call('POST', `/api/agents/${agentId}/rotate`);
    await open.call('POST', '/api/account/password', {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    const secrets = [issued.token, TEST_PASSWORD, NEW_PASSWORD].filter(
      (value): value is string => typeof value === 'string' && value.length > 0,
    );
    expect(secrets.length).toBeGreaterThanOrEqual(3);
    const raw = JSON.stringify((await open.call('GET', '/api/activity?limit=100')).json());
    for (const secret of secrets) expect(raw).not.toContain(secret);
  });

  it('combines filters and rejects invalid cursors and limits', async () => {
    open = await setup(true);
    await open.call('POST', '/api/agents', { name: 'one', scopes: ['services:read'] });
    const combined = (await open.call('GET', '/api/activity?kind=agent&outcome=success')).json();
    expect(combined.events).toHaveLength(1);
    const none = (await open.call('GET', '/api/activity?kind=agent&outcome=failure')).json();
    expect(none.events).toEqual([]);
    const app = open;
    await Promise.all(
      ['limit=0', 'limit=101', 'before=-1', 'before=abc', 'outcome=ok'].map(async (query) => {
        expect((await app.call('GET', `/api/activity?${query}`)).statusCode).toBe(400);
      }),
    );
  });
});
