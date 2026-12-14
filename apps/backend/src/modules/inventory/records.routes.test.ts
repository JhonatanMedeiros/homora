import { afterEach, beforeEach, expect, it } from 'vitest';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';

let test: InventoryApp;
beforeEach(async () => {
  test = await inventoryApp();
});
afterEach(() => test.close());

const base = '/api/inventory';

it('starts empty, with the starter categories and nothing converted from services', async () => {
  test.service('Media', 'https://media.example.test/');
  const { categories } = await test.send<{ categories: { key: string; kind: string }[] }>(
    'GET',
    `${base}/categories`,
  );
  expect(categories.map((category) => category.key)).toEqual(
    expect.arrayContaining(['server', 'mini-pc', 'nas', 'network', 'ups', 'disk', 'memory']),
  );
  expect(categories).toHaveLength(8);
  expect(await test.send('GET', `${base}/assets`)).toMatchObject({ items: [], total: 0 });
});

it('requires only a name and a category', async () => {
  const created = await test.asset('Office NAS');
  expect(await test.send('GET', `${base}/assets/${created.uid}`)).toMatchObject({
    name: 'Office NAS',
    kind: 'equipment',
    lifecycle: 'active',
    amount: null,
    serial: '',
    warranty: 'unknown',
  });
  const unnamed = await test.call('POST', `${base}/assets`, { categoryUid: 'category-nas' });
  expect(unnamed.statusCode).toBe(400);
});

it('refuses requests without a session', async () => {
  const response = await test.app.inject({ method: 'GET', url: `${base}/assets` });
  expect(response.statusCode).toBe(401);
});

it('keeps zero apart from unknown and stores money exactly', async () => {
  const free = await test.asset('Gift', 'category-nas', { amount: '0', currency: 'BRL' });
  expect(await test.send('GET', `${base}/assets/${free.uid}`)).toMatchObject({ amount: '0.00' });
  const paid = await test.asset('Paid', 'category-nas', { amount: '1234.5', currency: 'USD' });
  expect(await test.send('GET', `${base}/assets/${paid.uid}`)).toMatchObject({
    amount: '1234.50',
    currency: 'USD',
  });
  const yen = await test.call('POST', `${base}/assets`, {
    name: 'Yen',
    categoryUid: 'category-nas',
    amount: '1.5',
    currency: 'JPY',
  });
  expect(yen.statusCode).toBe(400);
});

it('rejects a competing edit with a recoverable conflict', async () => {
  const created = await test.asset('NAS');
  const edit = { name: 'Renamed', categoryUid: 'category-nas', version: created.version };
  expect(await test.send('PUT', `${base}/assets/${created.uid}`, edit)).toMatchObject({
    name: 'Renamed',
    version: 2,
  });
  const stale = await test.call('PUT', `${base}/assets/${created.uid}`, edit);
  expect(stale.statusCode).toBe(409);
  expect(stale.json()).toMatchObject({ code: 'inventory-conflict' });
});

it('keeps specifications when the category changes and refuses to change the kind', async () => {
  const specs = [{ key: 'bays', label: '', unit: '', value: '4' }];
  const created = await test.asset('NAS', 'category-nas', { specs });
  const moved = await test.send('PUT', `${base}/assets/${created.uid}`, {
    name: 'NAS',
    categoryUid: 'category-server',
    specs,
    version: created.version,
  });
  expect(moved).toMatchObject({ category: { key: 'server' }, specs });
  const wrong = await test.call('PUT', `${base}/assets/${created.uid}`, {
    name: 'NAS',
    categoryUid: 'category-disk',
    version: 2,
  });
  expect(wrong.json()).toMatchObject({ code: 'inventory-category-kind' });
});

it('duplicates the reusable description and nothing that identifies the unit', async () => {
  const source = await test.asset('NAS', 'category-nas', {
    manufacturer: 'Acme',
    model: 'N4',
    serial: 'SN-1',
    assetTag: 'T-1',
    supplier: 'Shop',
    amount: '10',
    currency: 'USD',
    warrantyUntil: '2030-01-01',
    notes: 'Private',
    specs: [{ key: 'bays', label: '', unit: '', value: '4' }],
  });
  const copy = await test.send('POST', `${base}/assets/${source.uid}/duplicate`, { name: 'NAS 2' });
  expect(copy).toMatchObject({
    name: 'NAS 2',
    manufacturer: 'Acme',
    model: 'N4',
    serial: '',
    assetTag: '',
    supplier: '',
    amount: null,
    warrantyUntil: null,
    notes: '',
    specs: [{ value: '4' }],
  });
});

it('flags a repeated serial for review without merging', async () => {
  await test.asset('First', 'category-nas', { serial: 'SN-9' });
  const second = await test.asset('Second', 'category-nas', { serial: 'sn-9' });
  expect(await test.send('GET', `${base}/assets/${second.uid}`)).toMatchObject({
    duplicates: [{ name: 'First', reason: 'serial' }],
  });
  expect(await test.send('GET', `${base}/assets`)).toMatchObject({ total: 2 });
});

it('searches and filters, with dates judged by the viewer', async () => {
  await test.asset('Alpha', 'category-nas', { serial: '100%', warrantyUntil: '2026-01-10' });
  await test.asset('Beta', 'category-disk', { manufacturer: 'Acme' });
  const list = (query: string) =>
    test.send<{ items: { name: string }[] }>('GET', `${base}/assets?${query}`);
  const names = async (query: string) => (await list(query)).items.map((item) => item.name);
  expect(await names('q=acme')).toEqual(['Beta']);
  expect(await names('q=100%25')).toEqual(['Alpha']);
  expect(await names('q=_')).toEqual([]);
  expect(await names('installation=spare')).toEqual(['Beta']);
  expect(await names('warranty=expired&today=2026-02-01')).toEqual(['Alpha']);
  expect(await names('warranty=expiring&today=2026-01-01')).toEqual(['Alpha']);
  expect(await names('category=category-disk')).toEqual(['Beta']);
  expect(await test.send('GET', `${base}/overview?today=2026-02-01`)).toMatchObject({
    equipment: 1,
    components: 1,
    spares: 1,
    expiredWarranties: { count: 1 },
  });
});

it('keeps a category that still has items', async () => {
  const category = await test.send<{ uid: string }>('POST', `${base}/categories`, {
    name: 'Printer',
    kind: 'equipment',
    fields: [{ key: 'dpi', label: 'DPI', unit: '' }],
  });
  await test.asset('Laser', category.uid);
  const refused = await test.call('DELETE', `${base}/categories/${category.uid}`);
  expect(refused.json()).toMatchObject({ code: 'inventory-category-in-use' });
});

it('audits who changed a record by its identity only', async () => {
  const created = await test.asset('Secret name', 'category-nas', { serial: 'SN-PRIVATE' });
  const rows = test.sqlite
    .prepare("SELECT actor,detail FROM audit_events WHERE action='inventory-create'")
    .all();
  expect(rows).toEqual([{ actor: expect.stringMatching(/^user:/u), detail: created.uid }]);
});
