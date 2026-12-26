/** Portable files: what leaves, what comes back, and what is left alone. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EnergyReport, ImportPreview, ImportResult } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';

let source: InventoryApp;
let target: InventoryApp;
let nas: { uid: string; version: number };
beforeAll(async () => {
  source = await inventoryApp();
  target = await inventoryApp();
  await journey(source);
});
afterAll(async () => {
  await source.close();
  await target.close();
});

/** A NAS in an office rack with a disk, an address, a service, a rate, figures and a diagram. */
async function journey(lab: InventoryApp) {
  const office = await lab.send<{ uid: string }>('POST', '/api/inventory/locations', {
    name: 'Office',
    parentUid: null,
  });
  const rack = await lab.send<{ uid: string }>('POST', '/api/inventory/racks', {
    name: 'Rack A',
    heightU: 12,
    locationUid: office.uid,
  });
  nas = await lab.asset('NAS', 'category-nas', {
    serial: 'SN-9',
    amount: '1234.50',
    currency: 'BRL',
    locationUid: office.uid,
  });
  const disk = await lab.asset('Disk A', 'category-disk');
  await lab.send('POST', `/api/inventory/assets/${disk.uid}/move`, {
    version: disk.version,
    hostUid: nas.uid,
    on: '2026-01-01',
    slot: 'bay 1',
  });
  const current = await lab.send<{ version: number }>('GET', `/api/inventory/assets/${nas.uid}`);
  await lab.send('PUT', `/api/inventory/assets/${nas.uid}/placement`, {
    version: current.version,
    rackUid: rack.uid,
    startU: 3,
    heightU: 2,
  });
  await lab.send('POST', `/api/inventory/assets/${nas.uid}/maintenance`, {
    performedOn: '2026-02-01',
    summary: 'Cleaned filters',
    details: '',
    nextReview: '2027-02-01',
    partUids: [],
    otherParts: ['fan filter'],
  });
  const monitorId = lab.service('Files', 'https://files.example.test');
  const linked = await lab.send<{ version: number }>('GET', `/api/inventory/assets/${nas.uid}`);
  await lab.send('PUT', `/api/inventory/assets/${nas.uid}/monitors`, {
    version: linked.version,
    links: [{ monitorId, primary: true }],
  });
  await lab.send('POST', '/api/inventory/networks', { name: 'Home' });
  const networkUid = String(lab.sqlite.prepare('SELECT uid FROM inventory_networks').get()!.uid);
  await lab.send('POST', `/api/inventory/networks/${networkUid}/subnets`, {
    name: 'LAN',
    cidr: '192.0.2.0/24',
  });
  const subnetUid = String(lab.sqlite.prepare('SELECT uid FROM inventory_subnets').get()!.uid);
  await lab.send('POST', '/api/inventory/addresses', {
    subnetUid,
    address: '192.0.2.10',
    status: 'assigned',
    assetUid: nas.uid,
  });
  await lab.send('PUT', '/api/inventory/energy/tariffs', {
    currency: 'BRL',
    effectiveFrom: '2026-01-01',
    rate: '0.9',
  });
  await lab.send('PUT', `/api/inventory/assets/${nas.uid}/consumption`, {
    effectiveFrom: '2026-01-01',
    watts: '100',
    hours: '24',
    currency: 'BRL',
  });
  const diagram = await lab.send<{ uid: string }>('POST', '/api/inventory/diagrams', {
    name: 'Office',
  });
  await lab.send('PUT', `/api/inventory/diagrams/${diagram.uid}`, {
    version: 1,
    name: 'Office',
    nodes: [
      {
        id: 'nas',
        kind: 'asset',
        assetUid: nas.uid,
        monitorId: null,
        label: '',
        x: 40,
        y: -8,
        width: 180,
        height: 72,
      },
    ],
    edges: [],
  });
}

const stay = (componentUid: string, hostUid: string) => ({
  componentUid,
  componentName: componentUid,
  hostUid,
  hostName: hostUid,
  installedOn: '2026-01-01',
  removedOn: null,
});
const file = async (lab: InventoryApp, query = 'format=json&inventory=true') => {
  const response = await lab.call('GET', `/api/config/export?${query}`);
  expect(response.statusCode).toBe(200);
  return response.body;
};
const section = (content: string) => JSON.parse(content).inventory;
const preview = (lab: InventoryApp, content: string) =>
  lab.send<ImportPreview>('POST', '/api/config/import/preview', { content });
const apply = (lab: InventoryApp, content: string, more: object = {}) =>
  lab.send<ImportResult>('POST', '/api/config/import/apply', { content, ...more });
const held = (lab: InventoryApp, table: string) =>
  Number(lab.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n);

describe('portable inventory', () => {
  it('stays out of a file unless asked for, and never carries row ids or secrets', async () => {
    const plain = JSON.parse(await file(source, 'format=json'));
    expect(plain.version).toBe(9);
    expect(plain.inventory).toBeUndefined();

    const full = JSON.parse(await file(source));
    expect(full.version).toBe(13);
    expect(JSON.stringify(full.inventory)).not.toMatch(/"(?:assetId|monitorId|connectionId)"/u);
    expect(full.inventory.monitors[0].monitor).toEqual({
      name: 'Files',
      url: 'https://files.example.test/',
    });
  });

  it('previews without writing, imports the same relationships, then leaves them alone', async () => {
    const content = await file(source);
    const seen = await preview(target, content);
    expect(seen.plan.inventory!.records.map((item) => item.status)).toEqual(['new', 'new', 'new']);
    // The service arrives with the same file, so it is not reported as missing.
    expect(seen.plan.inventory!.notices).toEqual([]);
    expect(held(target, 'inventory_assets')).toBe(0);
    expect(held(target, 'inventory_racks')).toBe(0);

    const applied = await apply(target, content);
    expect(applied.inventoryCreated).toBe(seen.plan.summary.newInventory);
    const moved = section(await file(target));
    const original = section(content);
    // Starter categories are each installation's own, so they are matched and not rewritten.
    expect({ ...moved, categories: [] }).toEqual({ ...original, categories: [] });
    // A file keeps no dates, so what it brings counts from the import and never before it.
    expect(
      target.sqlite
        .prepare(
          'SELECT linked_at IS NULL OR primary_since IS NULL AS undated FROM inventory_monitor_links',
        )
        .all(),
    ).toEqual([{ undated: 0 }]);

    const again = await preview(target, content);
    expect(again.plan.inventory!.records.map((item) => item.status)).toEqual([
      'existing',
      'existing',
      'existing',
    ]);
    expect(again.plan.summary.newInventory).toBe(0);
    await apply(target, content);
    expect(held(target, 'inventory_assets')).toBe(2);
    expect(held(target, 'inventory_maintenance')).toBe(1);
  });

  it('adds a chosen copy, reporting the position and address it cannot take', async () => {
    const content = await file(source);
    const result = await apply(target, content, { copyInventory: [nas.uid] });
    expect(result.plan.inventory!.records).toContainEqual(
      expect.objectContaining({ uid: nas.uid, status: 'copy' }),
    );
    expect(result.plan.inventory!.notices.map((item) => item.code)).toEqual(
      expect.arrayContaining(['not-added', 'possible-duplicate']),
    );
    expect(held(target, 'inventory_assets')).toBe(3);
    expect(held(target, 'inventory_placements')).toBe(1);
  });

  it('refuses a section out of shape and keeps a cycle of parts out', async () => {
    const content = JSON.parse(await file(source));
    content.inventory.assets[0].rowId = 7;
    const malformed = await preview(target, JSON.stringify(content));
    expect(malformed.plan.issues).toContainEqual(
      expect.objectContaining({ code: 'inventory-invalid' }),
    );
    expect(malformed.plan.inventory).toBeUndefined();

    const looped = JSON.parse(await file(source));
    const disk = looped.inventory.assets.find((item: { name: string }) => item.name === 'Disk A');
    const other = { ...disk, uid: 'synthetic-disk-b', name: 'Disk B' };
    looped.inventory.assets = [{ ...disk, uid: 'synthetic-disk-a', name: 'Disk C' }, other];
    looped.inventory.installations = [
      stay('synthetic-disk-a', 'synthetic-disk-b'),
      stay('synthetic-disk-b', 'synthetic-disk-a'),
    ];
    const empty = await inventoryApp();
    const result = await apply(empty, JSON.stringify(looped));
    expect(result.plan.inventory!.notices).toContainEqual({
      code: 'not-added',
      name: 'synthetic-disk-b',
    });
    expect(held(empty, 'inventory_installations')).toBe(1);
    await empty.close();
  });

  it('survives a database backup and restore', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const directory = mkdtempSync(join(tmpdir(), 'homora-inventory-'));
    const copy = join(directory, 'copy.db');
    source.sqlite.prepare('VACUUM INTO ?').run(copy);
    const restored = await inventoryApp(copy);
    expect(section(await file(restored))).toEqual(section(await file(source)));
    await restored.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it('carries the periods a record was out of use, so its estimates survive an import', async () => {
    const origin = await inventoryApp();
    const box = await origin.asset('Box');
    await origin.send('PUT', '/api/inventory/energy/tariffs', {
      currency: 'BRL',
      effectiveFrom: '2026-01-01',
      rate: '0.9',
    });
    await origin.send('PUT', `/api/inventory/assets/${box.uid}/consumption`, {
      effectiveFrom: '2026-01-01',
      watts: '100',
      hours: '24',
      currency: 'BRL',
    });
    const version = async () =>
      (await origin.send<{ version: number }>('GET', `/api/inventory/assets/${box.uid}`)).version;
    await origin.send('POST', `/api/inventory/assets/${box.uid}/retirement`, {
      version: await version(),
      mode: 'retire',
      on: '2026-01-10',
    });
    await origin.send('POST', `/api/inventory/assets/${box.uid}/restore`, {
      version: await version(),
      on: '2026-01-21',
      rack: false,
      host: false,
      addresses: [],
    });
    const content = await file(origin);
    expect(section(content).stoppages).toEqual([
      { assetUid: box.uid, stoppedOn: '2026-01-10', restoredOn: '2026-01-21' },
    ]);
    const copy = await inventoryApp();
    await apply(copy, content);
    const month = await copy.send<EnergyReport>(
      'GET',
      '/api/inventory/energy/report?from=2026-01-01&to=2026-01-30',
    );
    expect(month.rows.find((item) => item.name === 'Box')).toMatchObject({
      kWh: 48,
      countedDays: 20,
    });
    await origin.close();
    await copy.close();
  });
});
