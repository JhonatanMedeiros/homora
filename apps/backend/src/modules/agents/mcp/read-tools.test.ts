import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it } from 'vitest';
import { createMcp } from './index.js';
import { createProposalService } from '../proposals/index.js';

const text = (response: unknown) => (response as { content: { text: string }[] }).content[0]!.text;
const json = (response: unknown) => JSON.parse(text(response)) as unknown;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});
/** How many coverage gaps of each kind a response lists. */
const kinds = (value: unknown) => {
  const counts: Record<string, number> = {};
  for (const { kind } of (value as { items: { kind: string }[] }).items)
    counts[kind] = (counts[kind] ?? 0) + 1;
  return counts;
};

function fixture() {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  db.exec(`INSERT INTO service_groups(name,position,page_id) VALUES('Media',0,1),('Tools',1,1);
    INSERT INTO monitors(id,name) VALUES(1,'Cinema'),(2,'Wiki'),(3,'Router probe');
    INSERT INTO services(id,url,category,description,position) VALUES
    (1,'https://cinema.example.test/?token=synthetic-canary','Media','Movies',0),
    (2,'https://wiki.example.test/','Tools','Team notes',0);
    UPDATE monitors SET check_url='https://router.example.test/?key=synthetic-canary' WHERE id=3;
    INSERT INTO service_tags(service_id,tag) VALUES(2,'docs');
    INSERT INTO service_monitor_settings(service_id,failure_threshold,recovery_threshold,degraded_latency_ms)
      VALUES(1,4,2,900);`);
  const proposals = createProposalService(db);
  const client = async (scopes: string[]) => {
    const server = createMcp(db, { token: proposals.issue(scopes.join(' '), scopes).token });
    const value = new Client({ name: 'read-tools', version: '1' });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([value.connect(a), server.connect(b)]);
    return value;
  };
  cleanups.push(() => storage.close());
  return { db, client };
}

it('advertises every registered tool in get_homora_capabilities', async () => {
  const f = fixture();
  const reader = await f.client(['services:read']);
  const registered = (await reader.listTools()).tools.map((tool) => tool.name);
  const advertised = new Set(
    (
      json(await reader.callTool({ name: 'get_homora_capabilities' })) as {
        tools: { name: string }[];
      }
    ).tools.map((tool) => tool.name),
  );
  expect(registered.filter((name) => !advertised.has(name))).toEqual([]);
});

it('refuses each new read without its scope', async () => {
  const f = fixture();
  const none = await f.client(['audit:read']);
  const calls = [
    ['search', { query: 'a' }],
    ['get_monitoring_coverage', {}],
    ['list_heartbeats', {}],
    ['get_service_insights', { serviceId: 1 }],
    ['get_onboarding_status', {}],
    ['get_homora_version', {}],
    ['get_operational_summary', {}],
    ['list_acknowledgements', {}],
    ['get_widget_data', { pageWidgetId: 1 }],
    ['list_integration_catalog', {}],
  ] as const;
  const responses = await Promise.all(
    calls.map(([name, args]) => none.callTool({ name, arguments: args })),
  );
  expect(responses.map((response) => text(response))).toEqual(
    calls.map(() => 'Agent identity is missing, revoked, or lacks the required scope.'),
  );
});

it('filters services and searches across kinds, showing probes only with probes:read', async () => {
  const f = fixture();
  const services = await f.client(['services:read']);
  expect(
    json(await services.callTool({ name: 'list_services', arguments: { tag: 'docs' } })),
  ).toEqual([expect.objectContaining({ id: 2, name: 'Wiki' })]);
  expect(
    json(await services.callTool({ name: 'list_services', arguments: { group: 'Media' } })),
  ).toEqual([expect.objectContaining({ id: 1, url: 'https://cinema.example.test/' })]);
  // Nothing has been checked yet, so every card reads unknown.
  expect(
    json(await services.callTool({ name: 'list_services', arguments: { status: 'available' } })),
  ).toEqual([]);
  const found = text(await services.callTool({ name: 'search', arguments: { query: 'o' } }));
  expect(found).not.toContain('Router probe');
  expect(found).not.toContain('synthetic-canary');
  expect(JSON.parse(found)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: 'service', id: 1 }),
      expect.objectContaining({ kind: 'group', name: 'Tools' }),
      expect.objectContaining({ kind: 'tag', name: 'docs' }),
    ]),
  );
  const both = await f.client(['services:read', 'probes:read']);
  expect(json(await both.callTool({ name: 'search', arguments: { query: 'router' } }))).toEqual([
    { kind: 'probe', id: 3, name: 'Router probe' },
  ]);
});

it('returns insights with alert thresholds and no address', async () => {
  const f = fixture();
  const reader = await f.client(['services:read']);
  const response = await reader.callTool({
    name: 'get_service_insights',
    arguments: { serviceId: 1, range: '7d' },
  });
  expect(text(response)).not.toContain('synthetic-canary');
  expect(json(response)).toMatchObject({
    serviceId: 1,
    range: '7d',
    settings: { failureThreshold: 4, recoveryThreshold: 2, degradedLatencyMs: 900 },
    failingSince: null,
    recentChecks: [],
  });
  const missing = await reader.callTool({
    name: 'get_service_insights',
    arguments: { serviceId: 99 },
  });
  expect(missing.isError).toBe(true);
  expect(text(missing)).toContain('service-not-found');
});

it('hides probe coverage gaps from a services-only token', async () => {
  const f = fixture();
  const services = await f.client(['services:read']);
  expect(kinds(json(await services.callTool({ name: 'get_monitoring_coverage' })))).toEqual({
    service: 2,
  });
  const both = await f.client(['services:read', 'probes:read']);
  expect(kinds(json(await both.callTool({ name: 'get_monitoring_coverage' })))).toEqual({
    probe: 1,
    service: 2,
  });
});

it('lists maintenance for every monitor without notes, and acknowledgements', async () => {
  const f = fixture();
  const now = Date.now();
  f.db
    .prepare(
      "INSERT INTO service_maintenance(service_id,starts_at,ends_at,note) VALUES(1,?,?,'private note'),(2,?,?,'other note')",
    )
    .run(now - 1000, now + 60_000, now + 120_000, now + 180_000);
  f.db
    .prepare(
      'INSERT INTO service_acknowledgements(service_id,incident_id,acknowledged_at,muted_until) VALUES(2,NULL,?,?)',
    )
    .run(now, now + 600_000);
  const maintainer = await f.client(['maintenance:propose', 'incidents:read']);
  const windows = await maintainer.callTool({ name: 'list_maintenance', arguments: {} });
  expect(text(windows)).not.toContain('note');
  expect(json(windows)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ serviceId: 1 }),
      expect.objectContaining({ serviceId: 2 }),
    ]),
  );
  expect(json(await maintainer.callTool({ name: 'list_acknowledgements' }))).toEqual([
    { serviceId: 2, incidentId: null, acknowledgedAt: now, mutedUntil: now + 600_000 },
  ]);
});

it('points monitoring widgets to the equivalent tools and does not fetch external sources', async () => {
  const f = fixture();
  f.db.exec(`INSERT INTO page_widgets(id,page_id,type,name,config,position) VALUES
    (101,1,'recent-incidents','Incidents','{}',0),(102,1,'weather','Weather','{}',1),
    (103,1,'calendar','Calendar','{"url":"https://cal.example.test/private-token/basic.ics?key=x","days":7}',2),
    (104,1,'network-connectivity','References','{}',3)`);
  const reader = await f.client(['widgets:read']);
  expect(
    json(await reader.callTool({ name: 'get_widget_data', arguments: { pageWidgetId: 101 } })),
  ).toMatchObject({ data: null, equivalentTools: ['list_incidents', 'get_operational_summary'] });
  expect(
    json(await reader.callTool({ name: 'get_widget_data', arguments: { pageWidgetId: 102 } })),
  ).toMatchObject({ data: null, reason: 'external-source' });
  expect(
    json(await reader.callTool({ name: 'get_widget_data', arguments: { pageWidgetId: 104 } })),
  ).toMatchObject({ data: null, equivalentTools: ['list_probes', 'list_service_status'] });
  const missing = await reader.callTool({
    name: 'get_widget_data',
    arguments: { pageWidgetId: 999 },
  });
  expect(text(missing)).toContain('widget-not-found');
});

it('exposes only scoped heartbeat summaries, never event text or token hashes', async () => {
  const f = fixture();
  f.db.exec(`INSERT INTO monitors(id,name,check_type) VALUES(50,'Archive','heartbeat');
    INSERT INTO heartbeats(monitor_id,schedule,timezone,tolerance_ms,token_hash,activated_at,evaluated_at,next_at)
      VALUES(50,'{}','UTC',0,'secret-hash-canary',0,0,1000);
    INSERT INTO heartbeat_events(monitor_id,event_id,fingerprint,type,message,received_at,occurred_at)
      VALUES(50,'e','hash','signal','private-message-canary',10,10);`);
  const reader = await f.client(['probes:read']);
  const response = text(await reader.callTool({ name: 'list_heartbeats' }));
  expect(response).toContain('Archive');
  expect(response).not.toContain('secret-hash-canary');
  expect(response).not.toContain('private-message-canary');
});
