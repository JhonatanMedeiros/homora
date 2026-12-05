import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it, vi } from 'vitest';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createVault } from '../../../core/vault.js';
import { createApp } from '../../../app.js';
import { createMcp } from './index.js';

const announced = vi.hoisted(() => [] as { event: string; message: string }[]);
// Delivery is covered elsewhere; this records what reaches the channels.
vi.mock('../../notifications/index.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../notifications/index.js')>();
  return {
    ...original,
    createNotifications: (...args: Parameters<typeof original.createNotifications>) => ({
      ...original.createNotifications(...args),
      announce: (event: { event: string; message: string }) =>
        void announced.push({ event: event.event, message: event.message }),
    }),
  };
});

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  announced.length = 0;
  delete process.env.HOMORA_AGENT_TOKEN;
});

/** The web app and the MCP server on one database, with an agent that may report incidents. */
async function setup(scopes: string[]) {
  const dir = mkdtempSync(`${tmpdir()}/homora-mcp-incident-report-`);
  const path = `${dir}/data.sqlite`;
  const webDb = createDatabase(path);
  const mcpDb = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const headers = { cookie, origin: 'http://localhost:5173' };
  const app = createApp(webDb.db, 5173, auth, createVault(path));
  const post = (url: string, payload: Record<string, unknown>) =>
    app.inject({ method: 'POST', url, headers, payload });
  const agent = await post('/api/agents', { name: 'bot', scopes });
  process.env.HOMORA_AGENT_TOKEN = agent.json().token;
  const client = new Client({ name: 'test', version: '1' });
  const server = createMcp(getSqliteHandle(mcpDb.db));
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanup = async () => {
    await client.close();
    await server.close();
    await app.close();
    webDb.close();
    mcpDb.close();
    rmSync(dir, { recursive: true, force: true });
  };
  const card = (
    await post('/api/services', {
      name: 'NAS',
      url: 'http://nas.example.test',
      category: 'Storage',
    })
  ).json<{ id: number }>();
  const call = async (name: string, args: Record<string, unknown>) => {
    const response = await client.callTool({ name, arguments: args });
    const text = (response.content as { text: string }[])[0]!.text;
    return { isError: response.isError === true, text };
  };
  const approve = (text: string) =>
    post(`/api/proposals/${(JSON.parse(text) as { id: string }).id}/review`, { approve: true });
  return { app, headers, call, approve, serviceId: card.id, sqlite: getSqliteHandle(webDb.db) };
}

it('opens a reported incident only after approval, notifying like a person', async () => {
  const f = await setup(['incidents:report']);
  const proposal = await f.call('propose_incident_report', {
    serviceId: f.serviceId,
    phase: 'investigating',
    message: 'Provider outage',
  });
  expect(proposal.isError).toBe(false);
  expect(f.sqlite.prepare('SELECT COUNT(*) AS n FROM service_incidents').get()).toEqual({ n: 0 });
  expect((await f.approve(proposal.text)).statusCode).toBe(200);
  expect(
    f.sqlite
      .prepare(
        'SELECT i.origin,u.message,u.is_public AS isPublic FROM service_incidents i JOIN incident_updates u ON u.incident_id=i.id WHERE i.service_id=? AND i.ended_at IS NULL',
      )
      .all(f.serviceId),
  ).toEqual([{ origin: 'manual', message: 'Provider outage', isPublic: 0 }]);
  expect(announced).toEqual([{ event: 'reported', message: 'Provider outage' }]);
  expect(
    f.sqlite
      .prepare(
        "SELECT COUNT(*) AS n FROM audit_events WHERE action='incident-report' AND proposal_id IS NOT NULL",
      )
      .get(),
  ).toEqual({ n: 1 });
});

it('refuses a resolved report and a public one without public-status:propose', async () => {
  const f = await setup(['incidents:report', 'incidents:propose']);
  const resolved = await f.call('propose_incident_report', {
    serviceId: f.serviceId,
    phase: 'resolved',
    message: 'x',
  });
  expect(resolved.isError).toBe(true);
  const publicReport = await f.call('propose_incident_report', {
    serviceId: f.serviceId,
    phase: 'identified',
    message: 'x',
    isPublic: true,
  });
  expect(publicReport.text).toContain('lacks the required scope');
  const batch = await f.call('propose_batch', {
    items: [
      {
        kind: 'incident-report',
        change: { serviceId: f.serviceId, phase: 'identified', message: 'x', isPublic: true },
      },
    ],
  });
  expect(batch.text).toContain('lacks the required scope');
  expect(f.sqlite.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
});

it('publishes an approved public note when the agent may propose public status', async () => {
  const f = await setup(['incidents:report', 'incidents:propose', 'public-status:propose']);
  f.sqlite
    .prepare(
      "INSERT INTO service_incidents(service_id,started_at,ended_at,reason,failed_checks,origin) VALUES(?,1,2,'check-failed',1,'automatic')",
    )
    .run(f.serviceId);
  const report = await f.call('propose_incident_report', {
    serviceId: f.serviceId,
    phase: 'investigating',
    message: 'Looking into it',
    isPublic: true,
  });
  expect(report.isError).toBe(false);
  expect(JSON.parse(report.text)).toMatchObject({
    diff: { change: { kind: 'incident-report', change: { isPublic: true } } },
  });
  await f.approve(report.text);
  const { id: incidentId } = f.sqlite
    .prepare("SELECT id FROM service_incidents WHERE service_id=? AND origin='manual'")
    .get(f.serviceId) as { id: number };
  const note = await f.call('propose_incident_update', {
    serviceId: f.serviceId,
    incidentId,
    phase: 'resolved',
    message: 'Back to normal',
    isPublic: true,
  });
  await f.approve(note.text);
  expect(
    f.sqlite
      .prepare('SELECT message,is_public AS isPublic FROM incident_updates ORDER BY id')
      .all(),
  ).toEqual([
    { message: 'Looking into it', isPublic: 1 },
    { message: 'Back to normal', isPublic: 1 },
  ]);
  expect(announced.map((entry) => entry.event)).toEqual(['reported', 'reported-resolved']);
});
