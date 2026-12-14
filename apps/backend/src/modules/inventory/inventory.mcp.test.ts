import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';
import { createMcp } from '../agents/mcp/index.js';

let lab: InventoryApp;
const cleanups: (() => Promise<unknown>)[] = [];
beforeEach(async () => {
  lab = await inventoryApp();
});
afterEach(async () => {
  while (cleanups.length > 0) await cleanups.pop()!();
  await lab.close();
});

const SECRET = {
  serial: 'SERIAL-9931',
  notes: 'Behind the red panel',
  assetTag: 'TAG-private',
  supplier: 'Corner Shop',
  amount: '4321.00',
  currency: 'USD',
};
const READ = ['inventory:read'];
const PROPOSE = ['inventory:read', 'inventory:propose'];

async function agent(scopes: string[]) {
  const created = await lab.send<{ id: string; token: string }>('POST', '/api/agents', {
    name: 'bot',
    scopes,
  });
  const client = new Client({ name: 'test', version: '1' });
  const server = createMcp(lab.sqlite, { token: created.token });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanups.push(async () => {
    await client.close();
    await server.close();
  });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const response = await client.callTool({ name, arguments: args });
    const text = (response.content as { text: string }[])[0]!.text;
    return { isError: response.isError === true, text };
  };
  return { id: created.id, call };
}
const idOf = (text: string) => (JSON.parse(text) as { id: string }).id;
const review = (id: string, approve = true) =>
  lab.call('POST', `/api/proposals/${id}/review`, { approve });
const stored = () =>
  lab.sqlite
    .prepare('SELECT uid,name,model,lifecycle,version FROM inventory_assets ORDER BY id')
    .all() as { uid: string; name: string; model: string; lifecycle: string; version: number }[];
const audit = () =>
  lab.sqlite
    .prepare(
      "SELECT actor,action,result,detail FROM audit_events WHERE action LIKE 'inventory-%' AND proposal_id IS NOT NULL",
    )
    .all() as { actor: string; action: string; result: string; detail: string | null }[];
const nas = () => lab.asset('Office NAS', 'category-nas', { ...SECRET, manufacturer: 'Acme' });

describe('reading the inventory over MCP', () => {
  it('gives nothing to an agent without the inventory scope', async () => {
    const { uid } = await nas();
    const other = await agent(['services:read', 'probes:read', 'knowledge:read']);
    for (const [name, args] of [
      ['list_inventory', {}],
      ['get_inventory_item', { ref: uid }],
      ['list_inventory_categories', {}],
      ['propose_inventory_change', { op: 'update', assetUid: uid, record: { name: 'x' } }],
    ] as const) {
      const answer = await other.call(name, args);
      expect(answer.isError).toBe(true);
      expect(answer.text).not.toContain('Office NAS');
    }
  });

  it('answers with the allowed fields only, and searches nothing else', async () => {
    const { uid } = await nas();
    const reader = await agent(READ);
    const list = await reader.call('list_inventory');
    expect(JSON.parse(list.text)).toMatchObject({ total: 1 });
    const detail = await reader.call('get_inventory_item', { ref: uid });
    expect(JSON.parse(detail.text)).toEqual({
      ref: uid,
      kind: 'equipment',
      name: 'Office NAS',
      manufacturer: 'Acme',
      model: '',
      lifecycle: 'active',
      category: { ref: 'category-nas', name: expect.any(String), key: 'nas' },
      installedIn: null,
      parts: [],
    });
    for (const secret of Object.values(SECRET).filter((entry) => entry !== 'USD'))
      expect(`${list.text}${detail.text}`).not.toContain(secret);
    for (const query of [SECRET.serial, SECRET.notes, SECRET.assetTag, SECRET.supplier])
      expect(JSON.parse((await reader.call('list_inventory', { query })).text)).toMatchObject({
        total: 0,
      });
  });

  it('shows availability only to an agent that may read the monitor', async () => {
    const { uid, version } = await nas();
    const monitorId = lab.service('Media', 'https://media.example.test/');
    await lab.send('PUT', `/api/inventory/assets/${uid}/monitors`, {
      version,
      links: [{ monitorId, primary: true }],
    });
    const blind = await agent(READ);
    expect((await blind.call('get_inventory_item', { ref: uid })).text).not.toContain(
      'availability',
    );
    const watcher = await agent([...READ, 'services:read', 'probes:read']);
    expect(JSON.parse((await watcher.call('get_inventory_item', { ref: uid })).text)).toMatchObject(
      {
        availability: expect.any(String),
      },
    );
  });

  it('forgets a revoked token at once', async () => {
    await nas();
    const reader = await agent(READ);
    await lab.send('POST', `/api/agents/${reader.id}/revoke`);
    expect((await reader.call('list_inventory')).isError).toBe(true);
  });
});

describe('proposing inventory changes', () => {
  it('changes nothing until a person approves, then applies once', async () => {
    const bot = await agent(PROPOSE);
    const proposed = await bot.call('propose_inventory_change', {
      op: 'create',
      record: { name: 'Spare disk', categoryUid: 'category-disk' },
    });
    expect(proposed.isError).toBe(false);
    expect(stored()).toEqual([]);
    const id = idOf(proposed.text);
    expect((await review(id)).statusCode).toBe(200);
    expect(stored()).toMatchObject([{ name: 'Spare disk' }]);
    expect((await review(id)).statusCode).toBeGreaterThanOrEqual(400);
    expect(stored()).toHaveLength(1);
    expect(audit()).toEqual([
      expect.objectContaining({ action: 'inventory-create', detail: stored()[0]!.uid }),
    ]);
  });

  it('leaves data unchanged when rejected', async () => {
    const { uid } = await nas();
    const bot = await agent(PROPOSE);
    const before = stored();
    const proposed = await bot.call('propose_inventory_change', {
      op: 'update',
      assetUid: uid,
      record: { name: 'Renamed' },
    });
    expect((await review(idOf(proposed.text), false)).statusCode).toBe(200);
    expect(stored()).toEqual(before);
    expect(audit()).toEqual([]);
  });

  it('keeps the reviewer comparison and private fields away from the agent', async () => {
    const { uid } = await nas();
    const bot = await agent([...PROPOSE, 'proposals:create']);
    const proposed = await bot.call('propose_inventory_change', {
      op: 'update',
      assetUid: uid,
      record: { model: 'DS-1' },
    });
    const own = await bot.call('list_proposals');
    const one = await bot.call('get_proposal', { id: idOf(proposed.text) });
    expect(one.isError).toBe(false);
    for (const text of [proposed.text, own.text, one.text]) {
      expect(text).not.toContain('Office NAS');
      expect(text).not.toContain(SECRET.serial);
      expect(text).not.toContain(SECRET.notes);
    }
    const [waiting] = await lab.send<{ diff: string; author: string }[]>('GET', '/api/proposals');
    expect(JSON.parse(waiting!.diff)).toMatchObject({
      before: { record: { name: 'Office NAS', model: '' } },
      change: { kind: 'inventory', change: { record: { model: 'DS-1' } } },
    });
    expect(waiting!.author).toBe(bot.id);
  });

  it('refuses a stale change and one whose author was revoked', async () => {
    const { uid, version } = await nas();
    const bot = await agent(PROPOSE);
    const stale = await bot.call('propose_inventory_change', {
      op: 'update',
      assetUid: uid,
      record: { name: 'From the agent' },
    });
    await lab.send('PUT', `/api/inventory/assets/${uid}`, {
      name: 'From a person',
      categoryUid: 'category-nas',
      version,
    });
    expect((await review(idOf(stale.text))).statusCode).toBe(409);
    const revoked = await bot.call('propose_inventory_change', {
      op: 'update',
      assetUid: uid,
      record: { name: 'Too late' },
    });
    await lab.send('POST', `/api/agents/${bot.id}/revoke`);
    expect((await review(idOf(revoked.text))).statusCode).toBeGreaterThanOrEqual(400);
    expect(stored()).toMatchObject([{ name: 'From a person' }]);
  });

  it('links only a monitor the agent may see, answering alike for one it may not', async () => {
    const { uid } = await nas();
    const monitorId = lab.service('Media', 'https://media.example.test/');
    const link = { op: 'link-monitor', assetUid: uid, primary: true };
    const blind = await agent(PROPOSE);
    const hidden = await blind.call('propose_inventory_change', { ...link, monitorId });
    const missing = await blind.call('propose_inventory_change', { ...link, monitorId: 999 });
    expect(hidden.isError).toBe(true);
    expect(missing).toEqual(hidden);
    const bot = await agent([...PROPOSE, 'services:read']);
    const proposed = await bot.call('propose_inventory_change', { ...link, monitorId });
    expect((await review(idOf(proposed.text))).statusCode).toBe(200);
    expect(await lab.send('GET', `/api/inventory/assets/${uid}/monitors`)).toMatchObject({
      monitors: [{ monitorId, primary: true }],
    });
    expect(audit()).toMatchObject([{ action: 'inventory-link', detail: uid }]);
  });

  it('offers no undo, no automatic approval and no way to change the archive', async () => {
    const { uid } = await nas();
    const bot = await agent(PROPOSE);
    for (const category of ['content', 'monitoring', 'organization'])
      await lab.call('PUT', `/api/agents/${bot.id}/auto-approval`, { categories: [category] });
    const proposed = await bot.call('propose_inventory_change', {
      op: 'update',
      assetUid: uid,
      record: { lifecycle: 'repair' },
    });
    expect(stored()).toMatchObject([{ lifecycle: 'active' }]);
    await review(idOf(proposed.text));
    const undo = await lab.call('POST', `/api/proposals/${idOf(proposed.text)}/undo`);
    expect(undo.statusCode).toBeGreaterThanOrEqual(400);
    expect(stored()).toMatchObject([{ lifecycle: 'repair' }]);
    for (const lifecycle of ['retired', 'disposed']) {
      const refused = await bot.call('propose_inventory_change', {
        op: 'update',
        assetUid: uid,
        record: { lifecycle },
      });
      expect(refused.isError).toBe(true);
    }
  });

  it('cannot be asked for in a batch', async () => {
    const bot = await agent([...PROPOSE, 'proposals:create']);
    const batch = await bot.call('propose_batch', {
      items: [
        {
          kind: 'inventory',
          change: { op: 'create', record: { name: 'Bulk', categoryUid: 'category-nas' } },
        },
      ],
    });
    expect(batch.isError).toBe(true);
    expect(await lab.send('GET', '/api/proposals')).toEqual([]);
  });

  it('cannot hand itself the inventory through an agent proposal', async () => {
    const bot = await agent(['agents:propose', 'inventory:read']);
    const asked = await bot.call('propose_agent_create', {
      name: 'helper',
      scopes: ['inventory:read'],
    });
    expect(asked.isError).toBe(true);
    expect(await lab.send('GET', '/api/proposals')).toEqual([]);
  });
});
