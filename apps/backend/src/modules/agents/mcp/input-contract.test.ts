import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createProposalService } from '../proposals/index.js';
import { createMcp } from './index.js';

it('rejects invalid page proposals without storing or applying any change', async () => {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  const identity = createProposalService(db).issue('writer', [
    'proposals:create',
    'organization:propose',
  ]);
  const server = createMcp(db, { token: identity.token });
  const client = new Client({ name: 'input-contract', version: '1' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
    const before = db.prepare('SELECT id,name FROM pages ORDER BY id').all();
    const invalid = [
      { name: 'Missing operation' },
      { op: 'create' },
      { op: 'create', name: 42 },
      { op: 'create', name: '' },
      { op: 'create', name: 'x'.repeat(256) },
      { op: 'create', name: 'Valid', unexpected: true },
      { op: 'delete', id: 99999 },
    ];
    const responses = await Promise.all(
      invalid.map((args) => client.callTool({ name: 'propose_page_change', arguments: args })),
    );
    expect(responses.map((response) => response.isError)).toEqual(invalid.map(() => true));
    expect(db.prepare('SELECT id,name FROM pages ORDER BY id').all()).toEqual(before);
    expect(db.prepare('SELECT count(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
    const valid = await client.callTool({
      name: 'propose_page_change',
      arguments: { op: 'create', name: 'New page' },
    });
    expect(valid.isError).not.toBe(true);
    expect(db.prepare('SELECT count(*) AS n FROM service_proposals').get()).toEqual({ n: 1 });
    expect(db.prepare('SELECT id,name FROM pages ORDER BY id').all()).toEqual(before);
  } finally {
    await client.close();
    await server.close();
    storage.close();
  }
});
