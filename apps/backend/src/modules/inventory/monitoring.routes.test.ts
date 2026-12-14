/** Synthetic Proxmox and Beszel answers: no test reaches a real server. */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type {
  Asset,
  AssetMonitor,
  AssetSource,
  Suggestion,
  SuggestionSource,
} from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';
import { readSources, type SuggestionConnections } from './source-readings.js';
import { markSourcesStale } from './sources.js';
import { applySuggestion } from './suggestion-apply.js';
import { describeSources } from './suggestions.js';

let lab: InventoryApp;
let proxmoxId = 0;
let beszelId = 0;
const hosts = {
  nodes: [{ name: 'pve', status: 'online', metrics: { memory: { total: 32 * 1024 ** 3 } } }],
  guests: [{ vmid: 100, name: 'web', node: 'pve', type: 'qemu', status: 'running' }],
};
let systems = [{ id: 'abc123', name: 'pve', state: 'up', cpu: 90, memory: 50, disk: 10 }];
let offline = false;

const connections: SuggestionConnections = {
  suggestionSources: async () => [
    { id: proxmoxId, provider: 'proxmox', kind: 'hosts', name: 'Cluster' },
    { id: beszelId, provider: 'beszel', kind: 'systems', name: 'Hub' },
  ],
  inventoryData: async () => {
    if (offline) throw new Error('unreachable');
    return structuredClone(hosts);
  },
  systemsData: async () => systems,
};

beforeAll(async () => {
  lab = await inventoryApp();
  const connection = (type: string, name: string) =>
    Number(
      lab.sqlite
        .prepare('INSERT INTO integration_instances(type, name) VALUES (?, ?) RETURNING id')
        .get(type, name)!.id,
    );
  proxmoxId = connection('proxmox', 'Cluster');
  beszelId = connection('beszel', 'Hub');
});
afterAll(() => lab.close());
afterEach(() => {
  offline = false;
});

const sources = async () => describeSources(lab.sqlite, await readSources(connections));
const find = (all: SuggestionSource[], id: number, externalId: string) =>
  all
    .find((source) => source.connectionId === id)!
    .suggestions.find((item) => item.externalId === externalId)!;
const apply = async (connectionId: number, item: Suggestion, more: object) => {
  const [reading] = await readSources(connections, connectionId);
  return applySuggestion(lab.sqlite, reading!, {
    connectionId,
    externalId: item.externalId,
    fingerprint: item.fingerprint,
    action: 'create',
    fields: [],
    confirmPhysical: true,
    ...more,
  });
};
const count = () =>
  Number(lab.sqlite.prepare('SELECT COUNT(*) AS n FROM inventory_assets').get()!.n);

describe('suggestions', () => {
  it('reads without writing, and separates nodes, guests and systems', async () => {
    const all = await sources();
    expect(count()).toBe(0);
    expect(find(all, proxmoxId, 'node:pve')).toMatchObject({
      nature: 'node',
      status: 'new',
      ambiguous: true,
      fields: [
        { field: 'name', current: null, proposed: 'pve' },
        { field: 'memory', current: null, proposed: '32 GiB' },
      ],
    });
    expect(find(all, proxmoxId, 'qemu:100').nature).toBe('guest');
    // Utilization percentages of the hub become neither specifications nor power.
    expect(find(all, beszelId, 'abc123').fields.map((field) => field.field)).toEqual(['name']);
  });

  it('creates once per source identity and only with physical confirmation', async () => {
    const node = find(await sources(), proxmoxId, 'node:pve');
    const input = { categoryUid: 'category-server', fields: ['memory'] };
    await expect(apply(proxmoxId, node, { ...input, confirmPhysical: false })).rejects.toThrow(
      'inventory-confirmation',
    );
    const created = await apply(proxmoxId, node, input);
    expect(created).toMatchObject({
      name: 'pve',
      specs: [{ key: 'memory', unit: 'GiB', value: '32' }],
    });
    await expect(apply(proxmoxId, node, input)).rejects.toThrow('inventory-suggestion-stale');
    const again = find(await sources(), proxmoxId, 'node:pve');
    expect(again).toMatchObject({ status: 'linked', asset: { uid: created.uid }, fields: [] });
    await expect(apply(proxmoxId, again, input)).rejects.toThrow('inventory-conflict');
    expect(count()).toBe(1);
  });

  it('offers a diff for manual edits and changes only what is ticked', async () => {
    const [{ uid }] = lab.sqlite.prepare('SELECT uid FROM inventory_assets').all() as {
      uid: string;
    }[];
    const asset = await lab.send<Asset>('GET', `/api/inventory/assets/${uid}`);
    await lab.send('PUT', `/api/inventory/assets/${uid}`, {
      name: 'Basement server',
      categoryUid: 'category-server',
      specs: asset.specs,
      version: asset.version,
    });
    const linked = find(await sources(), proxmoxId, 'node:pve');
    expect(linked.fields).toEqual([{ field: 'name', current: 'Basement server', proposed: 'pve' }]);
    const kept = await apply(proxmoxId, linked, { action: 'update' });
    expect(kept.name).toBe('Basement server');
  });

  it('keeps links when a source is offline or returns nothing, and reports removals', async () => {
    offline = true;
    const down = (await sources()).find((source) => source.connectionId === proxmoxId)!;
    expect(down).toMatchObject({ state: 'offline', suggestions: [], missing: [] });
    offline = false;
    const node = hosts.nodes.pop()!;
    const guest = hosts.guests.pop()!;
    const empty = (await sources()).find((source) => source.connectionId === proxmoxId)!;
    expect(empty).toMatchObject({ state: 'empty', missing: [] });
    hosts.guests.push(guest);
    const gone = (await sources()).find((source) => source.connectionId === proxmoxId)!;
    expect(gone.missing).toMatchObject([{ externalId: 'node:pve' }]);
    hosts.nodes.push(node);
  });

  it('refuses a confirmation when the source changed meanwhile', async () => {
    const system = find(await sources(), beszelId, 'abc123');
    systems = [{ ...systems[0]!, name: 'renamed' }];
    await expect(apply(beszelId, system, { categoryUid: 'category-server' })).rejects.toThrow(
      'inventory-suggestion-stale',
    );
    expect(count()).toBe(1);
  });
});

describe('monitor links', () => {
  it('links many monitors, marks one as availability and drops deleted ones', async () => {
    const nas = await lab.asset('Watched NAS');
    const web = lab.service('Web', 'https://web.example');
    const files = lab.service('Files', 'https://files.example');
    const url = `/api/inventory/assets/${nas.uid}/monitors`;
    const two = await lab.call('PUT', url, {
      version: nas.version,
      links: [
        { monitorId: web, primary: true },
        { monitorId: files, primary: true },
      ],
    });
    expect(two.json()).toMatchObject({ code: 'inventory-invalid' });
    const saved = await lab.send<{ monitors: AssetMonitor[] }>('PUT', url, {
      version: nas.version,
      links: [
        { monitorId: web, primary: true },
        { monitorId: files, primary: false },
      ],
    });
    expect(saved.monitors.map((item) => [item.name, item.primary, item.status])).toEqual([
      ['Files', false, 'unknown'],
      ['Web', true, 'unknown'],
    ]);
    const available = () =>
      lab.send<{ items: { assetUid: string }[] }>('GET', '/api/inventory/availability');
    expect((await available()).items).toHaveLength(1);
    // The same associations, read from the monitor's side.
    const equipment = () =>
      lab.send<{ items: unknown[] }>('GET', '/api/inventory/monitor-equipment');
    expect((await equipment()).items).toEqual(
      expect.arrayContaining([
        { monitorId: web, assetUid: nas.uid, assetName: 'Watched NAS' },
        { monitorId: files, assetUid: nas.uid, assetName: 'Watched NAS' },
      ]),
    );
    lab.sqlite.prepare('DELETE FROM monitors WHERE id = ?').run(web);
    expect((await available()).items).toEqual([]);
    const after = await lab.send<{ monitors: AssetMonitor[] }>('GET', url);
    expect(after.monitors.map((item) => item.name)).toEqual(['Files']);
    lab.sqlite.prepare('UPDATE inventory_assets SET archived_at = 1 WHERE uid = ?').run(nas.uid);
    expect((await equipment()).items).toEqual([]);
  });

  it('marks approved sources for review when their connection is edited', async () => {
    const [{ uid }] = lab.sqlite
      .prepare(
        'SELECT a.uid FROM inventory_source_links s JOIN inventory_assets a ON a.id = s.asset_id',
      )
      .all() as { uid: string }[];
    const listed = () =>
      lab.send<{ sources: AssetSource[] }>('GET', `/api/inventory/assets/${uid}/sources`);
    expect((await listed()).sources[0]).toMatchObject({ externalId: 'node:pve', stale: false });
    markSourcesStale(lab.sqlite, proxmoxId);
    expect((await listed()).sources[0]!.stale).toBe(true);
  });
});
