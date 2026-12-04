import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { installAccessGuard, MissingAccessPolicyError, unmatchedAccess } from './auth-guard.js';

const origin = 'http://localhost:5173';

function guarded(session: boolean) {
  const app = Fastify();
  installAccessGuard(app, {
    allowedOrigins: new Set([origin]),
    hasSession: () => Promise.resolve(session),
  });
  for (const access of ['session', 'public', 'auth-flow', 'device', 'machine-push'] as const) {
    app.get(`/api/${access}`, { config: { access } }, () => ({ ok: true }));
    app.post(`/api/${access}`, { config: { access } }, () => ({ ok: true }));
  }
  return app;
}

describe('access guard', () => {
  it('refuses to register a route without an access policy', async () => {
    const app = Fastify();
    installAccessGuard(app, { allowedOrigins: new Set(), hasSession: () => Promise.resolve(true) });
    expect(() => app.get('/api/forgotten', () => ({}))).toThrow(MissingAccessPolicyError);
    // Inside a plugin the error surfaces when the application starts.
    void app.register((scope, _options, done) => {
      try {
        scope.post('/api/in-plugin', () => ({}));
        done();
      } catch (error) {
        done(error instanceof Error ? error : new Error(String(error)));
      }
    });
    await expect(app.ready()).rejects.toBeInstanceOf(MissingAccessPolicyError);
  });
});

describe('access guard requests', () => {
  it('refuses an unknown policy name', () => {
    const app = Fastify();
    installAccessGuard(app, { allowedOrigins: new Set(), hasSession: () => Promise.resolve(true) });
    expect(() =>
      app.get('/api/typo', { config: { access: 'sesion' as 'session' } }, () => ({})),
    ).toThrow(MissingAccessPolicyError);
  });

  it('requires a session only on session routes', async () => {
    const app = guarded(false);
    const statuses = await Promise.all(
      ['session', 'public', 'auth-flow', 'device', 'machine-push'].map(
        async (access) => (await app.inject(`/api/${access}`)).statusCode,
      ),
    );
    expect(statuses).toEqual([401, 200, 200, 200, 200]);
    expect((await guarded(true).inject('/api/session')).statusCode).toBe(200);
  });

  it('checks the origin of browser writes, not of token-authenticated machines', async () => {
    const app = guarded(true);
    const post = async (access: string, headers: Record<string, string>) =>
      (await app.inject({ method: 'POST', url: `/api/${access}`, headers })).statusCode;
    const policies = ['session', 'public', 'auth-flow', 'device', 'machine-push'];
    const without = await Promise.all(policies.map((access) => post(access, {})));
    const foreign = await Promise.all(
      policies.map((access) => post(access, { origin: 'https://evil.example' })),
    );
    const allowed = await Promise.all(policies.map((access) => post(access, { origin })));
    expect(without).toEqual([403, 403, 403, 200, 200]);
    expect(foreign).toEqual([403, 403, 403, 200, 200]);
    expect(allowed).toEqual([200, 200, 200, 200, 200]);
  });

  it('answers unmatched paths under the rules of their area', async () => {
    const app = guarded(false);
    expect((await app.inject('/api/nothing-here')).statusCode).toBe(401);
    expect((await app.inject('/elsewhere')).statusCode).toBe(404);
    expect(unmatchedAccess('/api/v1/unknown')).toBe('agent-rest');
    expect(unmatchedAccess('/api/auth/unknown')).toBe('auth-flow');
    expect(unmatchedAccess('/mcp')).toBe('agent-rest');
  });
});
