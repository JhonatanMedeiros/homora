import { createDatabase } from '@homora/db';
import { expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';

it('requires a web session, confirmation and HTTPS to issue a separate review credential', async () => {
  const database = createDatabase(':memory:');
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, ['https://homora.example.test']);
  const origin = 'https://homora.example.test';
  const headers = { cookie, origin };
  try {
    const device = await app.inject({
      method: 'POST',
      url: '/api/devices',
      headers,
      payload: { name: 'Phone' },
    });
    const { id, token } = device.json<{ id: string; token: string }>();
    const body = { deviceId: id, name: 'Phone review', confirmed: true };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/device-reviews',
          headers: { origin },
          payload: body,
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/device-reviews',
          headers,
          payload: { ...body, confirmed: false },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/device-reviews',
          headers: { cookie, origin: 'http://localhost:5173' },
          payload: body,
        })
      ).statusCode,
    ).toBe(403);
    const issued = await app.inject({
      method: 'POST',
      url: '/api/device-reviews',
      headers,
      payload: body,
    });
    expect(issued.statusCode).toBe(201);
    expect(issued.headers['cache-control']).toBe('no-store');
    const review = issued.json<{ id: string; token: string }>();
    expect(review.token).not.toBe(token);
    const list = await app.inject({
      method: 'GET',
      url: '/api/device-reviews',
      headers: { cookie },
    });
    expect(list.body).not.toContain(review.token);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/device/status',
          headers: { authorization: `Bearer ${review.token}` },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/device-reviews/${review.id}`, headers }))
        .statusCode,
    ).toBe(204);
  } finally {
    await app.close();
    database.close();
  }
});
