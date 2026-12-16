import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it } from 'vitest';
import { createMcp } from '../index.js';
import { createProposalService } from '../../proposals/index.js';

const text = (response: unknown) => (response as { content: { text: string }[] }).content[0]!.text;
const idOf = (response: unknown) => (JSON.parse(text(response)) as { id: string }).id;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

async function fixture(
  scopes = [
    'organization:propose',
    'groups:propose',
    'monitoring:propose',
    'layout:propose',
    'proposals:create',
  ],
) {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  db.exec(`INSERT INTO service_groups(id,name,position,page_id) VALUES(1,'Media',0,1);
    INSERT INTO monitors(id,name) VALUES(1,'Cinema'),(2,'Storage');
    INSERT INTO services(id,url,category,description,position) VALUES
      (1,'https://cinema.example.test/','Media','',0),(2,'https://storage.example.test/','Media','',1);
    INSERT INTO service_tags(service_id,tag) VALUES(1,'old');`);
  const proposals = createProposalService(db);
  const server = createMcp(db, { token: proposals.issue('agent', scopes).token });
  const client = new Client({ name: 'revert', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanups.push(() => storage.close());
  const state = () => ({
    groups: db.prepare('SELECT id,name,columns FROM service_groups ORDER BY id').all(),
    order: db.prepare('SELECT id FROM service_cards ORDER BY position').all(),
    tags: db.prepare('SELECT service_id,tag FROM service_tags ORDER BY 1,2').all(),
    pins: db.prepare('SELECT service_id FROM service_pins').all(),
    settings: db.prepare('SELECT * FROM service_monitor_settings').all(),
    dependencies: db.prepare('SELECT service_id,depends_on_id FROM service_dependencies').all(),
  });
  const approved = async (name: string, args: Record<string, unknown>) => {
    const response = await client.callTool({ name, arguments: args });
    expect(response.isError).not.toBe(true);
    expect(proposals.decide(idOf(response), true, 'user:admin')).toBe('approved');
    return idOf(response);
  };
  return { db, proposals, client, state, approved };
}

it('reverts each revertible change back to the state before it, after review', async () => {
  const f = await fixture();
  const start = f.state();
  const ids = [
    await f.approved('propose_card_order', { op: 'reorder', category: 'Media', ids: [2, 1] }),
    await f.approved('propose_group_change', { op: 'rename', id: 1, name: 'Movies' }),
    await f.approved('propose_group_change', { op: 'set-columns', id: 1, columns: 3 }),
    await f.approved('propose_service_tags', { serviceId: 1, tags: ['old', 'new'] }),
    await f.approved('propose_pin', { op: 'pin', serviceId: 2 }),
    await f.approved('propose_monitor_settings', {
      serviceId: 1,
      failureThreshold: 6,
      recoveryThreshold: 2,
      degradedLatencyMs: 500,
    }),
    await f.approved('propose_service_dependency', { op: 'link', serviceId: 1, dependsOnId: 2 }),
  ];
  expect(f.state()).not.toEqual(start);
  // Newest first, each reviewed before the next is proposed.
  await ids.reduceRight(async (previous, id) => {
    await previous;
    const revert = await f.client.callTool({
      name: 'propose_revert',
      arguments: { proposalId: id },
    });
    expect(revert.isError).not.toBe(true);
    expect(JSON.parse(text(revert))).toMatchObject({ diff: { revertOf: id } });
    expect(f.proposals.decide(idOf(revert), true, 'user:admin')).toBe('approved');
  }, Promise.resolve());
  expect(f.state()).toEqual(start);
});

it('refuses a revert when the state changed since, or when there is no exact inverse', async () => {
  const f = await fixture();
  const rename = await f.approved('propose_group_change', { op: 'rename', id: 1, name: 'Movies' });
  f.db.prepare("UPDATE service_groups SET name='Films' WHERE id=1").run();
  const superseded = await f.client.callTool({
    name: 'propose_revert',
    arguments: { proposalId: rename },
  });
  expect(JSON.parse(text(superseded))).toEqual({ code: 'revert-superseded' });
  const created = await f.approved('propose_group_change', { op: 'create', name: 'Lab' });
  const unsupported = await f.client.callTool({
    name: 'propose_revert',
    arguments: { proposalId: created },
  });
  expect(JSON.parse(text(unsupported))).toEqual({ code: 'revert-unsupported' });
  expect(
    f.db.prepare("SELECT COUNT(*) AS n FROM service_proposals WHERE state='pending'").get(),
  ).toEqual({
    n: 0,
  });
});

it('needs the scope the original change needed, and lets a person undo at once', async () => {
  const f = await fixture();
  const pin = await f.approved('propose_pin', { op: 'pin', serviceId: 1 });
  const other = createProposalService(f.db).issue('reader', ['monitoring:propose']).token;
  const server = createMcp(f.db, { token: other });
  const client = new Client({ name: 'other', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  const denied = await client.callTool({ name: 'propose_revert', arguments: { proposalId: pin } });
  expect(text(denied)).toContain('lacks the required scope');
  f.proposals.revertNow(pin, 'user:admin');
  expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_pins').get()).toEqual({ n: 0 });
  expect(
    f.db
      .prepare(
        "SELECT actor,detail LIKE 'revert:%' AS linked FROM audit_events WHERE action='review-revert'",
      )
      .all(),
  ).toEqual([{ actor: 'user:admin', linked: 1 }]);
  expect(() => f.proposals.revertNow(pin, 'user:admin')).toThrow('revert-superseded');
});

it('reverts Summary arrangement, visibility, acknowledgements and new-service defaults', async () => {
  const f = await fixture([
    'layout:propose',
    'public-status:propose',
    'incidents:propose',
    'settings:propose',
  ]);
  f.db.exec(`DELETE FROM page_widgets;
    INSERT INTO page_widgets(id,page_id,type,name,config,position) VALUES(101,1,'note','Note','{"text":"x"}',0);`);
  const snapshot = () => ({
    layout: f.db.prepare('SELECT device,widget_id FROM summary_layout_items').all(),
    isPublic: f.db.prepare('SELECT is_public FROM monitors WHERE id=1').get(),
    acks: f.db.prepare('SELECT service_id FROM service_acknowledgements').all(),
    defaults: f.db
      .prepare("SELECT value FROM app_settings WHERE key='new_services_allow_private'")
      .get(),
  });
  const start = snapshot();
  const ids = [
    await f.approved('propose_summary_layout', {
      pageId: 1,
      revision: 0,
      desktop: null,
      phone: [{ widgetId: 101 }],
    }),
    await f.approved('propose_public_visibility', { serviceId: 1, isPublic: true }),
    await f.approved('propose_acknowledgement', { op: 'ack', serviceId: 1 }),
    await f.approved('propose_service_defaults', { allowPrivate: true }),
  ];
  expect(snapshot()).not.toEqual(start);
  await Promise.all(
    ids.map(async (id) => {
      const revert = await f.client.callTool({
        name: 'propose_revert',
        arguments: { proposalId: id },
      });
      expect(revert.isError).not.toBe(true);
      return idOf(revert);
    }),
  ).then((reverts) =>
    reverts.map((id) => expect(f.proposals.decide(id, true, 'user:admin')).toBe('approved')),
  );
  expect(snapshot()).toMatchObject({ ...start, defaults: { value: 'false' } });
});
