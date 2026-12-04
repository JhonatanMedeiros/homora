import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppTestContext } from '../../test-support/app-test-context.js';

const context = await createAppTestContext();
const { app, cookie } = context;
const sameOrigin = { cookie, origin: 'http://localhost:5173' };
afterAll(context.close);
beforeAll(async () => {
  // The public status answers only when it is on and shows at least one service; the test of
  // that route below fails with 404 if this setup did not work.
  const service = await app.inject({
    method: 'POST',
    url: '/api/services',
    headers: sameOrigin,
    payload: { name: 'Shared', url: 'http://localhost:8096', category: 'Media' },
  });
  await app.inject({
    method: 'PUT',
    url: `/api/services/${service.json<{ id: number }>().id}/public`,
    headers: sameOrigin,
    payload: { isPublic: true },
  });
  await app.inject({
    method: 'PUT',
    url: '/api/public-status/admin',
    headers: sameOrigin,
    payload: { enabled: true },
  });
});

describe('security headers', () => {
  it.each([
    ['a signed-in API route', 'GET', '/api/groups', { cookie }, undefined, 200],
    ['the anonymous public status', 'GET', '/api/public/status', {}, undefined, 200],
    ['an unauthenticated API route', 'GET', '/api/groups', {}, undefined, 401],
    ['an unknown route', 'GET', '/api/does-not-exist', { cookie }, undefined, 404],
    [
      'a cross-origin change',
      'POST',
      '/api/groups',
      { ...sameOrigin, origin: 'https://evil.test' },
      '{}',
      403,
    ],
    [
      'a rejected body',
      'POST',
      '/api/groups',
      { ...sameOrigin, 'content-type': 'application/json' },
      '{',
      400,
    ],
  ] as const)('refuse framing on %s', async (_name, method, url, headers, payload, status) => {
    const response = await app.inject({ method, url, headers, payload });
    expect(response.statusCode).toBe(status);
    expect(response.headers).toMatchObject({
      'x-frame-options': 'DENY',
      'content-security-policy': "frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    });
  });
});
