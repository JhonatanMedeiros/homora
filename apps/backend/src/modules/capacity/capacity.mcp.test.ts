import type { DatabaseSync } from 'node:sqlite';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createMcp, createProposalService } from '../agents/index.js';
import { createCapacityStore } from './storage/store.js';

const id = 'd7fe67be-c101-4358-9e02-8b5a30a49c0d';
function seedSeries(sqlite: DatabaseSync) {
  const store = createCapacityStore(sqlite);
  store.register({
    id,
    sourceKind: 'agent',
    sourceId: 'private-source',
    resourceKey: 'private-key',
    resourceName: 'Server',
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: 0,
  });
  store.configure(
    id,
    {
      attention: 80,
      critical: 90,
      attentionRecovery: 75,
      criticalRecovery: 85,
      enterMs: 0,
      recoverMs: 0,
      intervalMs: 60_000,
    },
    0,
  );
  const now = Date.now();
  store.observe(id, { observedAt: now, receivedAt: now, used: 95, total: 100 });
}

async function client(sqlite: DatabaseSync, scopes: string[]) {
  const server = createMcp(sqlite, {
    token: createProposalService(sqlite).issue('Reader', scopes).token,
  });
  const instance = new Client({ name: 'test', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([instance.connect(a), server.connect(b)]);
  return instance;
}

it('scopes capacity reads and never returns source keys or credentials', async () => {
  const database = createDatabase(':memory:');
  const sqlite = getSqliteHandle(database.db);
  seedSeries(sqlite);
  const hosts = await client(sqlite, ['hosts:read']);
  const both = await client(sqlite, ['hosts:read', 'incidents:read']);
  const denied = await client(sqlite, ['services:read']);
  try {
    const listed = await hosts.callTool({ name: 'list_capacity', arguments: {} });
    expect(listed.isError).not.toBe(true);
    expect(JSON.stringify(listed)).toContain('Server');
    expect(JSON.stringify(listed)).not.toContain('private-source');
    expect(JSON.stringify(listed)).not.toContain('private-key');
    expect((await denied.callTool({ name: 'list_capacity', arguments: {} })).isError).toBe(true);
    expect((await hosts.callTool({ name: 'list_capacity_incidents', arguments: {} })).isError).toBe(
      true,
    );
    expect(
      (await both.callTool({ name: 'list_capacity_incidents', arguments: {} })).isError,
    ).not.toBe(true);
    expect(
      (await hosts.callTool({ name: 'get_capacity_history', arguments: { id, days: 91 } })).isError,
    ).toBe(true);
  } finally {
    await Promise.all([hosts.close(), both.close(), denied.close()]);
    database.close();
  }
});
