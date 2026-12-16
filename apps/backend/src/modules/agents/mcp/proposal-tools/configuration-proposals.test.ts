import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it } from 'vitest';
import { createMcp } from '../index.js';
import { createProposalService } from '../../proposals/index.js';

const text = (response: unknown) => (response as { content: { text: string }[] }).content[0]!.text;
const proposalId = (response: unknown) => (JSON.parse(text(response)) as { id: string }).id;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const ALL = ['monitoring:propose', 'layout:propose', 'settings:propose'];

async function fixture(scopes = ALL) {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  db.exec(`DELETE FROM page_widgets;
    INSERT INTO service_groups(id,name,position,page_id) VALUES(1,'Media',0,1);
    INSERT INTO monitors(id,name) VALUES(1,'Cinema'),(2,'Storage');
    INSERT INTO services(id,url,category,description,position) VALUES
      (1,'https://cinema.example.test/','Media','',0),(2,'https://storage.example.test/','Media','',1);
    INSERT INTO page_widgets(id,page_id,type,name,config,position) VALUES(7,1,'note','Note','{"text":"old"}',0);`);
  const proposals = createProposalService(db);
  const server = createMcp(db, { token: proposals.issue('agent', scopes).token });
  const client = new Client({ name: 'configuration', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanups.push(() => storage.close());
  const audit = (action: string) =>
    db.prepare('SELECT actor,detail FROM audit_events WHERE action=? ORDER BY id').all(action) as {
      actor: string;
      detail: string;
    }[];
  return { db, proposals, client, audit };
}

it('applies monitor thresholds and a dependency only after approval, auditing the reviewer', async () => {
  const f = await fixture();
  const settings = await f.client.callTool({
    name: 'propose_monitor_settings',
    arguments: { serviceId: 1, failureThreshold: 5, recoveryThreshold: 3, degradedLatencyMs: null },
  });
  const dependency = await f.client.callTool({
    name: 'propose_service_dependency',
    arguments: { op: 'link', serviceId: 1, dependsOnId: 2 },
  });
  expect(f.db.prepare('SELECT * FROM service_monitor_settings').all()).toEqual([]);
  expect(f.db.prepare('SELECT * FROM service_dependencies').all()).toEqual([]);
  expect(f.proposals.decide(proposalId(settings), true, 'user:admin')).toBe('approved');
  expect(f.proposals.decide(proposalId(dependency), true, 'user:admin')).toBe('approved');
  expect(
    f.db
      .prepare(
        'SELECT failure_threshold AS f,recovery_threshold AS r,degraded_latency_ms AS d FROM service_monitor_settings WHERE service_id=1',
      )
      .get(),
  ).toEqual({ f: 5, r: 3, d: null });
  expect(
    f.db.prepare('SELECT service_id AS s,depends_on_id AS d FROM service_dependencies').all(),
  ).toEqual([{ s: 1, d: 2 }]);
  expect(f.audit('service-monitoring-update')).toEqual([
    { actor: 'user:admin', detail: '1:5/3/off' },
  ]);
  expect(f.audit('service-dependency-add')).toEqual([
    { actor: 'user:admin', detail: 'service:1->2' },
  ]);
});

it('refuses a dependency that would close a cycle when it is proposed', async () => {
  const f = await fixture();
  f.db.exec('INSERT INTO service_dependencies(service_id,depends_on_id,created_at) VALUES(2,1,0)');
  const response = await f.client.callTool({
    name: 'propose_service_dependency',
    arguments: { op: 'link', serviceId: 1, dependsOnId: 2 },
  });
  expect(response.isError).toBe(true);
  expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
});

it('validates widget configuration with the widget definition and marks it stale when edited meanwhile', async () => {
  const f = await fixture();
  const invalid = await f.client.callTool({
    name: 'propose_widget_config',
    arguments: { id: 7, config: { text: 'new', extra: true } },
  });
  expect(invalid.isError).toBe(true);
  const valid = await f.client.callTool({
    name: 'propose_widget_config',
    arguments: { id: 7, config: { text: 'new' } },
  });
  f.db.prepare(`UPDATE page_widgets SET config='{"text":"edited by a person"}' WHERE id=7`).run();
  expect(() => f.proposals.decide(proposalId(valid), true, 'user:admin')).toThrow(
    'Configuration has changed',
  );
  expect(f.db.prepare('SELECT config FROM page_widgets WHERE id=7').get()).toEqual({
    config: '{"text":"edited by a person"}',
  });
  const own = await f.client.callTool({
    name: 'get_proposal',
    arguments: { id: proposalId(valid) },
  });
  expect(text(own)).not.toContain('edited by a person');
  expect(text(own)).not.toContain('"old"');
  const again = await f.client.callTool({
    name: 'propose_widget_config',
    arguments: { id: 7, config: { text: 'new' } },
  });
  expect(f.proposals.decide(proposalId(again), true, 'user:admin')).toBe('approved');
  expect(f.db.prepare('SELECT config FROM page_widgets WHERE id=7').get()).toEqual({
    config: '{"text":"new"}',
  });
});

it('arranges the Summary, sets group columns, adds a link type and changes defaults in one batch', async () => {
  const f = await fixture();
  const response = await f.client.callTool({
    name: 'propose_batch',
    arguments: {
      items: [
        {
          kind: 'summary-layout',
          change: { pageId: 1, revision: 0, desktop: null, phone: [{ widgetId: 7 }] },
        },
        { kind: 'group', change: { op: 'set-columns', id: 1, columns: 3 } },
        { kind: 'link-type', change: { op: 'create', name: 'Docs', color: 'blue' } },
        { kind: 'service-defaults', change: { allowPrivate: true } },
      ],
    },
  });
  expect(response.isError).not.toBe(true);
  const { batchId } = JSON.parse(text(response)) as { batchId: string };
  expect(f.proposals.decideBatch(batchId, true, 'user:admin')).toBe('approved');
  expect(
    f.db.prepare('SELECT device,widget_id AS widgetId FROM summary_layout_items').all(),
  ).toEqual([{ device: 'phone', widgetId: 7 }]);
  expect(f.db.prepare('SELECT columns FROM service_groups WHERE id=1').get()).toEqual({
    columns: 3,
  });
  expect(f.db.prepare('SELECT name,color FROM link_types').all()).toContainEqual({
    name: 'Docs',
    color: 'blue',
  });
  expect(
    f.db.prepare("SELECT value FROM app_settings WHERE key='new_services_allow_private'").get(),
  ).toEqual({ value: 'true' });
});

it('requires the matching scope, also for group columns and in batches', async () => {
  const f = await fixture(['groups:propose', 'monitoring:propose']);
  const calls = [
    ['propose_widget_config', { id: 7, config: { text: 'x' } }],
    ['propose_summary_layout', { pageId: 1, revision: 0, desktop: null, phone: null }],
    ['propose_link_type', { op: 'delete', id: 1 }],
    ['propose_service_defaults', { allowPrivate: true }],
    ['propose_group_change', { op: 'set-columns', id: 1, columns: 2 }],
    [
      'propose_batch',
      { items: [{ kind: 'group', change: { op: 'set-columns', id: 1, columns: 2 } }] },
    ],
  ] as const;
  const responses = await Promise.all(
    calls.map(([name, args]) => f.client.callTool({ name, arguments: args })),
  );
  expect(responses.map((response) => text(response))).toEqual(
    calls.map(() => 'Agent identity is missing, revoked, or lacks the required scope.'),
  );
  expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
});
