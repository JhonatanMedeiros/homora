import { createDatabase, getSqliteHandle } from '@homora/db';
import { parsePhoneReview } from '@homora/device-contract';
import { expect, it, vi } from 'vitest';
import Fastify from 'fastify';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';
import { createProposalService } from './proposals/index.js';
import { registerPhoneReviewRoutes } from './agent-phone.routes.js';
import { createDeviceReviewStore, createDeviceStore } from '../devices/index.js';
import { createAuditLog } from '../../core/audit.js';
import type { createServiceMonitor } from '../monitoring/index.js';

it('requires the review credential and binds a single decision to the displayed version', async () => {
  const database = createDatabase(':memory:');
  const sqlite = getSqliteHandle(database.db);
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, ['https://homora.example.test']);
  const headers = { cookie, origin: 'https://homora.example.test' };
  try {
    const device = (
      await app.inject({ method: 'POST', url: '/api/devices', headers, payload: { name: 'Phone' } })
    ).json<{ id: string; token: string }>();
    const review = (
      await app.inject({
        method: 'POST',
        url: '/api/device-reviews',
        headers,
        payload: { deviceId: device.id, name: 'Phone review', confirmed: true },
      })
    ).json<{ id: string; token: string }>();
    const proposals = createProposalService(sqlite);
    const author = proposals.issue('Agent', ['proposals:create']);
    const proposal = proposals.propose(author.id, {
      op: 'create',
      service: { name: 'Service', url: 'https://example.test', category: 'Home' },
    });
    const path = `/api/phone-review/proposals/${proposal.id}`;
    const credential = { authorization: `Bearer ${review.token}` };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/phone-review/bind',
          headers: credential,
          payload: { readToken: device.token },
        })
      ).json(),
    ).toEqual({ ok: true });
    const another = (
      await app.inject({ method: 'POST', url: '/api/devices', headers, payload: { name: 'Watch' } })
    ).json<{ token: string }>();
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/phone-review/bind',
          headers: credential,
          payload: { readToken: another.token },
        })
      ).statusCode,
    ).toBe(401);
    expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: path,
          headers: { authorization: `Bearer ${device.token}` },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: path,
          headers: { authorization: 'Bearer hmr_wrong' },
        })
      ).statusCode,
    ).toBe(401);
    const listing = await app.inject({
      method: 'GET',
      url: '/api/phone-review/proposals',
      headers: credential,
    });
    expect(listing.json().items).toContainEqual(
      expect.objectContaining({ id: proposal.id, author: 'Agent', supported: true }),
    );
    const detail = await app.inject({ method: 'GET', url: path, headers: credential });
    expect(detail.statusCode).toBe(200);
    expect(detail.headers['cache-control']).toBe('no-store');
    expect(detail.json().change).toMatchObject({ op: 'create', service: { name: 'Service' } });
    const version = detail.json<{ version: string }>().version;
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `${path}/decision`,
          headers: credential,
          payload: { approve: true, version: '0'.repeat(64) },
        })
      ).statusCode,
    ).toBe(409);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `${path}/decision`,
          headers: credential,
          payload: { approve: true, version },
        })
      ).json(),
    ).toEqual({ state: 'approved' });
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `${path}/decision`,
          headers: credential,
          payload: { approve: false, version },
        })
      ).statusCode,
    ).toBe(409);
    expect(
      sqlite
        .prepare(
          "SELECT actor,result FROM audit_events WHERE action='review' AND result='approved'",
        )
        .get(),
    ).toEqual({ actor: `device:${review.id}`, result: 'approved' });
    const card = sqlite.prepare('SELECT id FROM services').get();
    const cardId = Number(card?.id);
    const update = proposals.propose(author.id, {
      op: 'update',
      id: cardId,
      service: { name: 'Changed', url: 'https://example.test', category: 'Home' },
    });
    const updatePath = `/api/phone-review/proposals/${update.id}`;
    const updateDetail = await app.inject({ method: 'GET', url: updatePath, headers: credential });
    expect(updateDetail.statusCode).toBe(200);
    expect(parsePhoneReview(updateDetail.json())).not.toBeNull();
    expect(updateDetail.json().before).toMatchObject({
      id: cardId,
      name: 'Service',
      links: [],
      host: null,
    });
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `${updatePath}/decision`,
          headers: credential,
          payload: { approve: false, version: updateDetail.json().version },
        })
      ).json(),
    ).toEqual({ state: 'rejected' });
    expect(sqlite.prepare('SELECT name FROM monitors WHERE id=?').get(cardId)).toEqual({
      name: 'Service',
    });
    const batch = proposals.proposeBatch(author.id, [
      {
        kind: 'service',
        change: {
          op: 'create',
          service: { name: 'Batch', url: 'https://example.test', category: 'Home' },
        },
      },
    ]);
    const batchPath = `/api/phone-review/proposals/${batch.proposals[0].id}`;
    expect(
      (await app.inject({ method: 'GET', url: batchPath, headers: credential })).statusCode,
    ).toBe(409);
    for (const approve of [true, false])
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `${batchPath}/decision`,
            headers: credential,
            payload: { approve, version: '0'.repeat(64) },
          })
        ).statusCode,
      ).toBe(409);
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: '/api/phone-review/credential',
          headers: credential,
        })
      ).statusCode,
    ).toBe(204);
    expect(
      (await app.inject({ method: 'GET', url: '/api/phone-review/proposals', headers: credential }))
        .statusCode,
    ).toBe(401);
    const replacement = (
      await app.inject({
        method: 'POST',
        url: '/api/device-reviews',
        headers,
        payload: { deviceId: device.id, name: 'Phone review', confirmed: true },
      })
    ).json<{ id: string; token: string }>();
    await app.inject({ method: 'DELETE', url: `/api/device-reviews/${replacement.id}`, headers });
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/phone-review/proposals',
          headers: { authorization: `Bearer ${replacement.token}` },
        })
      ).statusCode,
    ).toBe(401);
  } finally {
    await app.close();
    database.close();
  }
});

it('invalidates the monitor on approval but not rejection', async () => {
  const database = createDatabase(':memory:');
  const sqlite = getSqliteHandle(database.db);
  const app = Fastify();
  const invalidate = vi.fn<() => Promise<void>>(async () => {});
  const monitor = { invalidate } as unknown as ReturnType<typeof createServiceMonitor>;
  const proposals = createProposalService(sqlite);
  const read = createDeviceStore(sqlite).issue('Phone');
  const review = createDeviceReviewStore(sqlite).issue(read.id, 'Phone');
  registerPhoneReviewRoutes(app, sqlite, proposals, monitor, createAuditLog(sqlite));
  const headers = { authorization: `Bearer ${review.token}` };
  try {
    const agent = proposals.issue('Agent', ['proposals:create']);
    const decision = async (name: string, approve: boolean) => {
      const proposal = proposals.propose(agent.id, {
        op: 'create',
        service: { name, url: 'https://example.test', category: 'Home' },
      });
      const detail = await app.inject({
        method: 'GET',
        url: `/api/phone-review/proposals/${proposal.id}`,
        headers,
      });
      expect(detail.statusCode).toBe(200);
      return app.inject({
        method: 'POST',
        url: `/api/phone-review/proposals/${proposal.id}/decision`,
        headers,
        payload: { approve, version: detail.json().version },
      });
    };
    expect((await decision('Rejected', false)).statusCode).toBe(200);
    expect(invalidate).not.toHaveBeenCalled();
    expect((await decision('Approved', true)).statusCode).toBe(200);
    expect(invalidate).toHaveBeenCalledTimes(1);
  } finally {
    await app.close();
    database.close();
  }
});
