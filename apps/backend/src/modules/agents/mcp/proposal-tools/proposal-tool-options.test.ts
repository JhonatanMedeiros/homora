import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it } from 'vitest';
import { createMcp } from '../index.js';
import { createProposalService } from '../../proposals/index.js';
import { reviewUrlOf } from './proposal-tool-options.js';

const text = (response: unknown) => (response as { content: { text: string }[] }).content[0]!.text;
const json = (response: unknown) => JSON.parse(text(response)) as Record<string, unknown>;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

async function fixture() {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  db.exec(`INSERT INTO service_groups(id,name,position,page_id) VALUES(1,'Media',0,1);
    INSERT INTO monitors(id,name) VALUES(1,'Cinema');
    INSERT INTO services(id,url,category,description,position) VALUES(1,'https://cinema.example.test/','Media','',0);`);
  const proposals = createProposalService(db);
  const token = proposals.issue('agent', [
    'organization:propose',
    'monitoring:propose',
    'hosts:propose',
  ]).token;
  const server = createMcp(db, { token });
  const client = new Client({ name: 'options', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanups.push(() => storage.close());
  const saved = () => ({
    proposals: db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get(),
    audit: db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='proposal'").get(),
    pages: db.prepare('SELECT COUNT(*) AS n FROM pages').get(),
  });
  return { client, saved };
}

it('validates a dry run and saves nothing, not even the audit entry', async () => {
  const f = await fixture();
  const before = f.saved();
  const response = await f.client.callTool({
    name: 'propose_page_change',
    arguments: { op: 'create', name: 'Lab', dryRun: true },
  });
  expect(response.isError).not.toBe(true);
  expect(json(response)).toMatchObject({
    dryRun: true,
    state: 'pending',
    diff: { kind: 'managed', change: { kind: 'page', change: { op: 'create', name: 'Lab' } } },
  });
  expect(json(response).id).toBeUndefined();
  expect(f.saved()).toEqual(before);
});

it('reports an invalid change in a dry run the same way as a real proposal', async () => {
  const f = await fixture();
  const response = await f.client.callTool({
    name: 'propose_service_dependency',
    arguments: { op: 'link', serviceId: 1, dependsOnId: 1, dryRun: true },
  });
  expect(response.isError).toBe(true);
  expect(f.saved().proposals).toEqual({ n: 0 });
});

it('dry-runs a whole batch', async () => {
  const f = await fixture();
  const response = await f.client.callTool({
    name: 'propose_batch',
    arguments: {
      dryRun: true,
      items: [
        { kind: 'page', change: { op: 'create', name: 'Lab' } },
        { kind: 'pin', change: { op: 'pin', serviceId: 1 } },
      ],
    },
  });
  expect(response.isError).not.toBe(true);
  expect(json(response)).toMatchObject({ dryRun: true });
  expect((json(response).proposals as unknown[]).length).toBe(2);
  expect(f.saved().proposals).toEqual({ n: 0 });
});

it('points a saved proposal to the review screen and offers no dry run where it would await', async () => {
  const f = await fixture();
  const response = await f.client.callTool({
    name: 'propose_page_change',
    arguments: { op: 'create', name: 'Lab' },
  });
  expect(json(response)).toMatchObject({ reviewUrl: reviewUrlOf() });
  expect(f.saved().proposals).toEqual({ n: 1 });
  const host = (await f.client.listTools()).tools.find((tool) => tool.name === 'propose_host_link');
  expect(Object.keys(host!.inputSchema.properties!)).not.toContain('dryRun');
});

it('builds an absolute review address from the first allowed origin', () => {
  expect(reviewUrlOf('https://homora.example.test,https://other.example.test')).toBe(
    'https://homora.example.test/manage/agents',
  );
  expect(reviewUrlOf('')).toBe('/manage/agents');
});
