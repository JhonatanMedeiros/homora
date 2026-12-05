import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it } from 'vitest';
import { createMcp } from '../agents/mcp/index.js';
import { createProposalService } from '../agents/proposals/index.js';

const text = (response: unknown) => (response as { content: { text: string }[] }).content[0]!.text;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const containers = [
  {
    Id: 'aaaaaaaaaaaa0000',
    Names: ['/media'],
    Labels: {
      'homora.name': 'Media',
      'homora.url': 'https://media.example.test/?token=synthetic-canary',
      'homora.group': 'Apps',
    },
  },
  {
    Id: 'bbbbbbbbbbbb0000',
    Names: ['/wiki'],
    Labels: { 'homora.name': 'Wiki', 'homora.url': 'https://wiki.example.test/' },
  },
];

async function fixture() {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  const proposals = createProposalService(db);
  const token = proposals.issue('discovery', ['discovery:read', 'proposals:create']).token;
  const server = createMcp(db, { token, docker: { list: async () => containers } });
  const client = new Client({ name: 'discovered-cards', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanups.push(() => storage.close());
  return { db, proposals, client };
}

it('proposes several discovered cards in one batch without private access or query strings', async () => {
  const f = await fixture();
  const response = await f.client.callTool({
    name: 'propose_discovered_cards',
    arguments: { items: [{ id: 'aaaaaaaaaaaa' }, { id: 'bbbbbbbbbbbb' }] },
  });
  expect(response.isError).not.toBe(true);
  expect(text(response)).not.toContain('synthetic-canary');
  const { batchId } = JSON.parse(text(response)) as { batchId: string };
  expect(f.proposals.decideBatch(batchId, true, 'user:admin')).toBe('approved');
  expect(
    f.db
      .prepare('SELECT name,url,allow_private AS allowPrivate FROM service_cards ORDER BY name')
      .all(),
  ).toEqual([
    { name: 'Media', url: 'https://media.example.test/', allowPrivate: 0 },
    { name: 'Wiki', url: 'https://wiki.example.test/', allowPrivate: 0 },
  ]);
});

it('proposes nothing when one suggestion is gone', async () => {
  const f = await fixture();
  const response = await f.client.callTool({
    name: 'propose_discovered_cards',
    arguments: { items: [{ id: 'aaaaaaaaaaaa' }, { id: 'cccccccccccc' }] },
  });
  expect(response.isError).toBe(true);
  expect(text(response)).toContain('discovered-card-unavailable: items[1]');
  expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
});
