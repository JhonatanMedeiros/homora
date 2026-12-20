import { expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../../app.js';
import { createProposalService } from './proposals/index.js';
import { createTestSession } from '../../test-support/test-auth.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('../monitoring/monitor.js', () => ({
  createServiceMonitor: () => ({
    run: async () => {},
    invalidate: async () => {},
    snapshot: () => ({}),
  }),
  startServiceMonitor: () => () => {},
}));

async function setup() {
  const database = createDatabase(':memory:');
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth);
  const sqlite = getSqliteHandle(database.db);
  const headers = { origin: 'http://localhost:5173', cookie };
  sqlite.exec("INSERT INTO service_groups(id,name,position,page_id) VALUES(1,'Media',0,1)");
  const agent = (
    await app.inject({
      method: 'POST',
      url: '/api/agents',
      headers,
      payload: { name: 'bot', scopes: ['groups:propose'] },
    })
  ).json<{ id: string }>();
  const policy = (payload: object, withSession = true) =>
    app.inject({
      method: 'PUT',
      url: `/api/agents/${agent.id}/auto-approval`,
      headers: withSession ? headers : { origin: headers.origin },
      payload,
    });
  const close = async () => {
    await app.close();
    database.close();
  };
  return { app, sqlite, headers, agentId: agent.id, policy, close };
}

it('lets only a signed-in person set the policy, with known categories', async () => {
  const f = await setup();
  try {
    const read = await f.app.inject({
      method: 'GET',
      url: `/api/agents/${f.agentId}/auto-approval`,
      headers: f.headers,
    });
    expect(read.json()).toEqual({ categories: [] });
    expect((await f.policy({ categories: ['connections'] })).statusCode).toBe(400);
    expect((await f.policy({ categories: ['organization'] }, false)).statusCode).toBe(401);
    expect((await f.policy({ categories: ['organization'] })).json()).toEqual({
      categories: ['organization'],
    });
  } finally {
    await f.close();
  }
});

it('lists an auto-approval in the inbox and undoes it once', async () => {
  const f = await setup();
  try {
    await f.policy({ categories: ['organization'] });
    const proposal = createProposalService(f.sqlite).proposeManaged(f.agentId, {
      kind: 'group',
      change: { op: 'rename', id: 1, name: 'Movies' },
    });
    expect(proposal.state).toBe('approved');
    const inbox = await f.app.inject({
      method: 'GET',
      url: '/api/inbox?limit=20',
      headers: f.headers,
    });
    expect(inbox.json().items).toEqual([
      expect.objectContaining({
        kind: 'auto-approved',
        serviceName: 'bot',
        reason: 'group',
        proposalId: proposal.id,
      }),
    ]);
    const undo = () =>
      f.app.inject({
        method: 'POST',
        url: `/api/proposals/${proposal.id}/revert`,
        headers: f.headers,
      });
    expect((await undo()).statusCode).toBe(200);
    expect(f.sqlite.prepare('SELECT name FROM service_groups WHERE id=1').get()).toEqual({
      name: 'Media',
    });
    expect((await undo()).json()).toMatchObject({ code: 'revert-superseded' });
  } finally {
    await f.close();
  }
});

it('previews an undo without saving anything, and says when it is done or blocked', async () => {
  const f = await setup();
  try {
    await f.policy({ categories: ['organization'] });
    const service = createProposalService(f.sqlite);
    const rename = (name: string) =>
      service.proposeManaged(f.agentId, { kind: 'group', change: { op: 'rename', id: 1, name } });
    const first = rename('Movies');
    const preview = async (id: string) =>
      (
        await f.app.inject({
          method: 'GET',
          url: `/api/proposals/${id}/revert-preview`,
          headers: f.headers,
        })
      ).json<{ status: string }>().status;
    const rows = () => f.sqlite.prepare('SELECT COUNT(*) AS n FROM service_proposals').get();
    const before = rows();
    expect(await preview(first.id)).toBe('clean');
    expect(rows()).toEqual(before);
    expect(f.sqlite.prepare('SELECT name FROM service_groups WHERE id=1').get()).toEqual({
      name: 'Movies',
    });
    const second = rename('Films');
    expect(await preview(first.id)).toBe('superseded');
    await f.app.inject({
      method: 'POST',
      url: `/api/proposals/${second.id}/revert`,
      headers: f.headers,
    });
    expect(await preview(second.id)).toBe('reverted');
    expect(await preview('0'.repeat(32))).toBe('unavailable');
    const listed = await f.app.inject({ method: 'GET', url: '/api/proposals', headers: f.headers });
    const row = listed
      .json<{ id: string; autoApproved: boolean; reviewedAt: number; reviewer?: string }[]>()
      .find((item) => item.id === first.id)!;
    expect(row.autoApproved).toBe(true);
    expect(row.reviewedAt).toBeGreaterThan(0);
    expect(row.reviewer).toBeUndefined();
  } finally {
    await f.close();
  }
});

it('previews only for a signed-in person', async () => {
  const f = await setup();
  try {
    const anonymous = await f.app.inject({
      method: 'GET',
      url: `/api/proposals/${'0'.repeat(32)}/revert-preview`,
    });
    expect(anonymous.statusCode).toBe(401);
  } finally {
    await f.close();
  }
});
