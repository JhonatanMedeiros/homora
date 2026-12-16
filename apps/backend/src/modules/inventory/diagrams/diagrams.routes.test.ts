import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Diagram, DiagramNodeInput } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeAll(async () => {
  lab = await inventoryApp();
});
afterAll(() => lab.close());

const node = (id: string, more: Partial<DiagramNodeInput> = {}): DiagramNodeInput => ({
  id,
  kind: 'text',
  assetUid: null,
  monitorId: null,
  label: '',
  x: 0,
  y: 0,
  width: 160,
  height: 64,
  ...more,
});
const create = (name: string) => lab.send<Diagram>('POST', '/api/inventory/diagrams', { name });
const read = (uid: string) => lab.send<Diagram>('GET', `/api/inventory/diagrams/${uid}`);
const save = (diagram: Diagram, nodes: DiagramNodeInput[], edges: object[] = []) =>
  lab.call('PUT', `/api/inventory/diagrams/${diagram.uid}`, {
    version: diagram.version,
    name: diagram.name,
    nodes,
    edges,
  });
const count = (table: string) =>
  Number(lab.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n);

describe('diagrams', () => {
  it('keeps positions, follows renames and never changes what it draws', async () => {
    const asset = await lab.asset('NAS');
    const monitorId = lab.service('Files', 'https://files.example.test');
    const empty = await create('Office');
    const note = '<img src=x onerror=alert(1)>';
    const drawn = await save(
      empty,
      [
        node('nas', { kind: 'asset', assetUid: asset.uid, x: -40, y: 120 }),
        node('files', { kind: 'service', monitorId, x: 300 }),
        node('note', { label: note }),
      ],
      [{ id: 'line', from: 'nas', to: 'files', label: 'serves' }],
    );
    expect(drawn.statusCode).toBe(200);
    await lab.send('PUT', `/api/inventory/assets/${asset.uid}`, {
      version: asset.version,
      name: 'Storage',
      categoryUid: 'category-nas',
    });

    const held = await read(empty.uid);
    expect(held.nodes.map((item) => [item.id, item.label, item.reference, item.x, item.y])).toEqual(
      [
        ['nas', 'Storage', 'present', -40, 120],
        ['files', 'Files', 'present', 300, 0],
        ['note', note, null, 0, 0],
      ],
    );
    expect(held.nodes[1]!.observed).toMatchObject({ status: 'unknown' });
    expect(held.nodes[0]!.observed).toBeNull();
    expect(held.edges).toEqual([{ id: 'line', from: 'nas', to: 'files', label: 'serves' }]);
    expect(count('inventory_monitor_links')).toBe(0);
    expect(count('inventory_placements')).toBe(0);
    expect(count('inventory_addresses')).toBe(0);
  });

  it('refuses a stale copy and drawings that do not hold together', async () => {
    const first = await create('Concurrent');
    expect((await save(first, [node('a')])).statusCode).toBe(200);
    const late = await save(first, [node('b')]);
    expect(late.statusCode).toBe(409);
    expect(late.json()).toMatchObject({ code: 'inventory-conflict' });

    const current = await read(first.uid);
    for (const [nodes, edges] of [
      [[node('a'), node('a')], []],
      [[node('a')], [{ id: 'e', from: 'a', to: 'gone', label: '' }]],
      [[node('a')], [{ id: 'e', from: 'a', to: 'a', label: '' }]],
    ] as const) {
      const refused = await save(current, [...nodes], [...edges]);
      expect(refused.json()).toMatchObject({ code: 'inventory-invalid' });
    }
    const unknown = await save(current, [node('a', { kind: 'asset', assetUid: 'nothing' })]);
    expect(unknown.statusCode).toBe(404);
    expect((await read(first.uid)).nodes.map((item) => item.id)).toEqual(['a']);
  });

  it('shows archived and deleted references without losing the drawing', async () => {
    const asset = await lab.asset('Old server', 'category-server');
    const diagram = await create('History');
    await save(diagram, [node('old', { kind: 'asset', assetUid: asset.uid })]);
    const before = await read(diagram.uid);
    const impact = await lab.send<{ fingerprint: string; diagrams: string[] }>(
      'GET',
      `/api/inventory/assets/${asset.uid}/deletion`,
    );
    expect(impact.diagrams).toEqual(['History']);
    await lab.send('POST', `/api/inventory/assets/${asset.uid}/delete`, {
      fingerprint: impact.fingerprint,
    });

    expect((await save(before, [])).statusCode).toBe(409);
    const after = await read(diagram.uid);
    expect(after.nodes[0]).toMatchObject({
      reference: 'missing',
      assetUid: null,
      label: 'Old server',
    });
    const resaved = await save(after, [
      node('old', { kind: 'asset', label: after.nodes[0]!.label }),
    ]);
    expect(resaved.json<Diagram>().nodes[0]).toMatchObject({
      reference: 'missing',
      label: 'Old server',
    });
  });

  it('removes a diagram and leaves its records, and requires a signed-in person', async () => {
    const asset = await lab.asset('Kept');
    const diagram = await create('Disposable');
    await save(diagram, [node('k', { kind: 'asset', assetUid: asset.uid })]);
    await lab.send('DELETE', `/api/inventory/diagrams/${diagram.uid}`);
    expect((await lab.call('GET', `/api/inventory/diagrams/${diagram.uid}`)).statusCode).toBe(404);
    expect((await lab.call('GET', `/api/inventory/assets/${asset.uid}`)).statusCode).toBe(200);
    const anonymous = await lab.app.inject({ method: 'GET', url: '/api/inventory/diagrams' });
    expect(anonymous.statusCode).toBe(401);
  });
});
