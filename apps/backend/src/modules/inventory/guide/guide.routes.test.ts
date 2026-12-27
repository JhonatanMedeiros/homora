/** The guide of the Network page through its routes: every step follows what is really set up. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { NetworkGuide } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';

const URL = '/api/inventory/network-guide';
let lab: InventoryApp;
beforeEach(async () => {
  lab = await inventoryApp();
});
afterEach(() => lab.close());

const read = () => lab.send<NetworkGuide>('GET', URL);
const done = async () =>
  (await read()).steps.filter((step) => step.done).map((step) => String(step.id));
const probe = (address: string, connectivityReference: boolean) =>
  lab.send('POST', '/api/probes', {
    name: address,
    address,
    checkType: 'ping',
    allowPrivate: true,
    connectivityReference,
  });
const connect = (type: string) =>
  Number(
    lab.sqlite
      .prepare('INSERT INTO integration_instances(type,name) VALUES(?,?) RETURNING id')
      .get(type, type)!.id,
  );
const device = (name: string) =>
  lab.send<{ uid: string }>('POST', '/api/inventory/network-devices', {
    name,
    categoryUid: 'category-network',
  });

it('starts with every step to do, in order, and not hidden', async () => {
  const guide = await read();
  expect(guide.dismissed).toBe(false);
  expect(guide.steps.map((step) => step.id)).toEqual([
    'internet',
    'source',
    'devices',
    'names',
    'entry',
    'house',
  ]);
  expect(guide.steps.some((step) => step.done || step.skipped)).toBe(false);
});

it('counts only a reference outside the local network as watching the internet', async () => {
  await probe('http://192.0.2.1', false);
  await probe('http://192.168.10.1', true);
  expect(await done()).toEqual([]);
  await probe('http://1.1.1.1', true);
  expect(await done()).toEqual(['internet']);
});

it('asks for the consent of a source before saying that devices are seen', async () => {
  connect('speedtest-tracker');
  expect(await done()).toEqual([]);
  const id = connect('omada');
  await device('Television');
  // A device typed by hand does not stand in for the reading the source could give.
  expect(await done()).toEqual(['source', 'names']);
  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: true });
  expect(await done()).toEqual(['source', 'devices', 'names']);
});

it('follows devices, the internet entry and the house without any integration', async () => {
  const { uid } = await device('Router');
  expect(await done()).toEqual(['devices', 'names']);
  const link = await lab.send<{ id: number }>('POST', '/api/inventory/topology/links', {
    fromUid: uid,
    to: { type: 'internet' },
    label: '',
  });
  expect(await done()).toEqual(['devices', 'names', 'entry']);
  await lab.send('POST', `/api/inventory/topology/links/${link.id}/end`);
  expect(await done()).toEqual(['devices', 'names']);
  await lab.send('PUT', '/api/inventory/house', {
    version: 0,
    floors: [
      {
        uid: 'ground',
        name: 'Ground floor',
        rooms: [{ id: 'a', locationUid: null, name: 'Room', x: 0, y: 0, width: 3, height: 3 }],
        walls: [],
        accessPoints: [],
      },
    ],
  });
  expect(await done()).toEqual(['devices', 'names', 'house']);
});

it('keeps what was hidden and skipped, each on its own', async () => {
  const skipped = async () =>
    (await read()).steps.filter((step) => step.skipped).map((step) => step.id);
  await lab.send('PUT', URL, { skipped: ['house', 'source', 'house'] });
  await lab.send('PUT', URL, { dismissed: true });
  expect((await read()).dismissed).toBe(true);
  expect(await skipped()).toEqual(['source', 'house']);
  await lab.send('PUT', URL, { dismissed: false, skipped: [] });
  expect((await read()).dismissed).toBe(false);
  expect(await skipped()).toEqual([]);
});

it('refuses unknown steps and fields, and survives a damaged value', async () => {
  expect((await lab.call('PUT', URL, { skipped: ['other'] })).statusCode).toBe(400);
  expect((await lab.call('PUT', URL, { done: true })).statusCode).toBe(400);
  lab.sqlite.prepare("INSERT INTO app_settings(key,value) VALUES('network-guide','{broken')").run();
  expect((await read()).dismissed).toBe(false);
});

it('answers only a signed-in person', async () => {
  expect((await lab.app.inject({ method: 'GET', url: URL })).statusCode).toBe(401);
});
