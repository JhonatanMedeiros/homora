import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it } from 'vitest';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createVault } from '../../../core/vault.js';
import { createApp } from '../../../app.js';
import { createMcp } from './index.js';

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  delete process.env.HOMORA_AGENT_TOKEN;
});

type CallResult = { isError: boolean; body: Record<string, unknown> };

/** Input the advertised schema refuses comes back as a plain-text MCP error, not JSON. */
function parseCall(isError: boolean, text: string): CallResult {
  const body = text.startsWith('{') ? (JSON.parse(text) as Record<string, unknown>) : { text };
  return { isError, body };
}

/** The web app and the MCP server on one database, closed after each test. */
async function openStack() {
  const dir = mkdtempSync(`${tmpdir()}/homora-mcp-incident-updates-`);
  const path = `${dir}/data.sqlite`;
  const webDb = createDatabase(path);
  const mcpDb = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const headers = { cookie, origin: 'http://localhost:5173' };
  const app = createApp(webDb.db, 5173, auth, createVault(path));
  const client = new Client({ name: 'test', version: '1' });
  const server = createMcp(getSqliteHandle(mcpDb.db));
  cleanup = async () => {
    await client.close();
    await server.close();
    await app.close();
    webDb.close();
    mcpDb.close();
    rmSync(dir, { recursive: true, force: true });
  };
  const connect = async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([client.connect(a), server.connect(b)]);
  };
  const call = async (name: string, args: Record<string, unknown>) => {
    const response = await client.callTool({ name, arguments: args });
    return parseCall(response.isError === true, (response.content as { text: string }[])[0].text);
  };
  const post = (url: string, payload: Record<string, unknown>) =>
    app.inject({ method: 'POST', url, headers, payload });
  return { app, headers, post, call, connect, sqlite: getSqliteHandle(webDb.db) };
}

/** An agent that reads and proposes, and a card with a privately reported incident. */
async function setup() {
  const stack = await openStack();
  const { post } = stack;
  const agent = await post('/api/agents', {
    name: 'bot',
    scopes: ['incidents:read', 'incidents:propose'],
  });
  process.env.HOMORA_AGENT_TOKEN = agent.json().token;
  await stack.connect();
  const card = (
    await post('/api/services', {
      name: 'NAS',
      url: 'http://nas.example.test',
      category: 'Storage',
    })
  ).json<{ id: number }>();
  const { incident } = (
    await post(`/api/services/${card.id}/incidents`, {
      phase: 'investigating',
      message: 'Private triage note',
      isPublic: false,
    })
  ).json<{ incident: { id: number } }>();
  const propose = (args: Record<string, unknown>) =>
    stack.call('propose_incident_update', { serviceId: card.id, incidentId: incident.id, ...args });
  return {
    ...stack,
    propose,
    agentId: agent.json<{ id: string }>().id,
    serviceId: card.id,
    incidentId: incident.id,
  };
}

it('lets an agent read the updates of an incident, private ones included', async () => {
  const { call, incidentId } = await setup();
  const read = await call('get_incident', { id: incidentId });
  expect(read.body).toMatchObject({
    origin: 'manual',
    updates: [
      { phase: 'investigating', message: 'Private triage note', isPublic: false, author: 'user' },
    ],
  });
});

it('lists alert decisions without the private report message or delivery details', async () => {
  const { call } = await setup();
  const response = await call('list_alert_decisions', {});
  expect(response.isError).toBe(false);
  expect(response.body.decisions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ eventType: 'reported', outcome: 'no-channels' }),
    ]),
  );
  expect(JSON.stringify(response.body)).not.toMatch(
    /Private triage note|channelId|secret|reason/iu,
  );
});

it('keeps an agent note pending until review, and never lets an agent publish', async () => {
  const { propose, sqlite } = await setup();
  const proposal = await propose({ phase: 'resolved', message: 'Power restored' });
  expect(proposal.isError).toBe(false);
  expect(sqlite.prepare('SELECT COUNT(*) AS n FROM incident_updates').get()).toEqual({ n: 1 });
  const publish = await propose({ phase: 'monitoring', message: 'x', isPublic: true });
  expect(publish.isError).toBe(true);
  const unknown = await propose({ incidentId: 9999, phase: 'identified', message: 'x' });
  expect(unknown.isError).toBe(true);
});

it('writes an approved note as private, by the agent, audited, closing a reported incident', async () => {
  const { app, headers, post, propose, sqlite, agentId, serviceId, incidentId } = await setup();
  const proposal = await propose({ phase: 'resolved', message: 'Power restored' });
  const review = await post(`/api/proposals/${String(proposal.body.id)}/review`, {
    approve: true,
  });
  expect(review.statusCode).toBe(200);
  expect(
    sqlite
      .prepare(
        'SELECT phase,message,is_public AS isPublic,author FROM incident_updates ORDER BY id DESC LIMIT 1',
      )
      .get(),
  ).toEqual({
    phase: 'resolved',
    message: 'Power restored',
    isPublic: 0,
    author: `agent:${agentId}`,
  });
  // An approved resolution closes a reported incident, like a person's.
  expect(
    sqlite
      .prepare('SELECT ended_at IS NOT NULL AS closed FROM service_incidents WHERE id=?')
      .get(incidentId),
  ).toEqual({ closed: 1 });
  expect(
    sqlite
      .prepare(
        "SELECT detail,proposal_id IS NOT NULL AS reviewed FROM audit_events WHERE action='incident-update'",
      )
      .all(),
  ).toEqual([{ detail: `${serviceId}:${incidentId}:resolved`, reviewed: 1 }]);
  const list = await app.inject({
    method: 'GET',
    url: `/api/services/${serviceId}/incidents/${incidentId}/updates`,
    headers,
  });
  expect(list.json().updates[1]).toMatchObject({ author: { kind: 'agent', name: 'bot' } });
});

it('rolls back an approved resolution when its alert decision cannot be recorded', async () => {
  const { post, propose, sqlite, incidentId } = await setup();
  const proposal = await propose({ phase: 'resolved', message: 'Power restored' });
  sqlite.exec(`CREATE TRIGGER fail_reported_alert BEFORE INSERT ON alert_decisions
    BEGIN SELECT RAISE(ABORT, 'synthetic storage failure'); END`);
  const review = await post(`/api/proposals/${String(proposal.body.id)}/review`, { approve: true });
  expect(review.statusCode).toBeGreaterThanOrEqual(400);
  expect(
    sqlite.prepare('SELECT ended_at FROM service_incidents WHERE id=?').get(incidentId),
  ).toEqual({ ended_at: null });
  expect(
    sqlite
      .prepare('SELECT COUNT(*) AS n FROM incident_updates WHERE incident_id=?')
      .get(incidentId),
  ).toEqual({ n: 1 });
  expect(
    sqlite
      .prepare('SELECT COUNT(*) AS n FROM alert_decisions WHERE event_type=?')
      .get('reported-resolved'),
  ).toEqual({ n: 0 });
});

it('rolls back a manual report when its alert decision cannot be recorded', async () => {
  const { post, sqlite } = await openStack();
  const card = (
    await post('/api/services', {
      name: 'Router',
      url: 'http://router.example.test',
      category: 'Network',
    })
  ).json<{ id: number }>();
  sqlite.exec(`CREATE TRIGGER fail_reported_alert BEFORE INSERT ON alert_decisions
    BEGIN SELECT RAISE(ABORT, 'synthetic storage failure'); END`);
  const response = await post(`/api/services/${card.id}/incidents`, {
    phase: 'investigating',
    message: 'Investigating',
    isPublic: false,
  });
  expect(response.statusCode).toBeGreaterThanOrEqual(400);
  // The monitor may open its own incident meanwhile: the synthetic address never answers.
  expect(
    sqlite.prepare("SELECT COUNT(*) AS n FROM service_incidents WHERE origin='manual'").get(),
  ).toEqual({ n: 0 });
  expect(sqlite.prepare('SELECT COUNT(*) AS n FROM incident_updates').get()).toEqual({ n: 0 });
});

it('cancels pending alert follow-ups when an approved proposal resolves an incident', async () => {
  const { post, propose, sqlite, serviceId, incidentId } = await setup();
  const decision = sqlite
    .prepare(
      "SELECT id FROM alert_decisions WHERE monitor_id=? AND event_type='reported' ORDER BY id DESC LIMIT 1",
    )
    .get(serviceId) as { id: number };
  sqlite
    .prepare(
      "INSERT INTO alert_follow_ups(decision_id,incident_id,channel_id,step,occurrence,kind,deadline_at,next_attempt_at) VALUES(?,?,1,0,0,'reminder',?,?)",
    )
    .run(decision.id, incidentId, Date.now() + 60_000, Date.now() + 60_000);
  const proposal = await propose({ phase: 'resolved', message: 'Power restored' });
  expect(sqlite.prepare('SELECT state FROM alert_follow_ups').get()).toEqual({ state: 'pending' });
  const review = await post(`/api/proposals/${String(proposal.body.id)}/review`, { approve: true });
  expect(review.statusCode).toBe(200);
  expect(sqlite.prepare('SELECT state,reason FROM alert_follow_ups').get()).toEqual({
    state: 'cancelled',
    reason: 'Incident closed or acknowledged',
  });
});
