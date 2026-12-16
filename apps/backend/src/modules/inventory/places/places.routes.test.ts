import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type {
  Asset,
  InventoryLocation,
  LocationRemoval,
  RackDetail,
  RestorePreview,
} from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeAll(async () => {
  lab = await inventoryApp();
});
afterAll(() => lab.close());

const code = (response: { json: () => unknown }) => (response.json() as { code: string }).code;
const read = (uid: string) => lab.send<Asset>('GET', `/api/inventory/assets/${uid}`);
const location = (name: string, parentUid: string | null = null) =>
  lab.send<InventoryLocation>('POST', '/api/inventory/locations', { name, parentUid });
const rack = (name: string, heightU: number, locationUid: string | null = null) =>
  lab.send<RackDetail>('POST', '/api/inventory/racks', { name, heightU, locationUid });
const getRack = (uid: string) => lab.send<RackDetail>('GET', `/api/inventory/racks/${uid}`);
const place = async (uid: string, rackUid: string, startU: number, heightU = 1) => {
  const { version } = await read(uid);
  return lab.call('PUT', `/api/inventory/assets/${uid}/placement`, {
    version,
    rackUid,
    startU,
    heightU,
  });
};

describe('locations', () => {
  it('nests places, refuses cycles and moves contents up on removal', async () => {
    const home = await location('Home');
    const office = await location('Office', home.uid);
    const cabinet = await location('Cabinet', office.uid);
    expect(cabinet.path).toEqual(['Home', 'Office', 'Cabinet']);
    const cycle = await lab.call('PUT', `/api/inventory/locations/${home.uid}`, {
      name: 'Home',
      parentUid: cabinet.uid,
      version: home.version,
    });
    expect(code(cycle)).toBe('inventory-location-cycle');

    const nas = await lab.asset('Office NAS', 'category-nas', { locationUid: office.uid });
    const listed = await lab.send<{ total: number }>(
      'GET',
      `/api/inventory/assets?location=${home.uid}`,
    );
    expect(listed.total).toBe(1);

    const removal = await lab.send<LocationRemoval>(
      'GET',
      `/api/inventory/locations/${office.uid}/removal`,
    );
    expect(removal).toMatchObject({
      places: ['Cabinet'],
      assets: ['Office NAS'],
      parent: 'Home',
    });
    await lab.send('POST', `/api/inventory/locations/${office.uid}/delete`, {
      fingerprint: removal.fingerprint,
    });
    expect((await read(nas.uid)).location).toMatchObject({ uid: home.uid });
  });

  it('limits how deep places nest', async () => {
    let parent = (await location('L1')).uid;
    for (let level = 2; level <= 8; level++) parent = (await location(`L${level}`, parent)).uid;
    const deeper = await lab.call('POST', '/api/inventory/locations', {
      name: 'L9',
      parentUid: parent,
    });
    expect(code(deeper)).toBe('inventory-limit');
  });
});

describe('racks', () => {
  it('keeps 1U and 2U boundaries, rejects overlaps and releases space on moves', async () => {
    const office = await location('Rack room');
    const first = await rack('Main', 4, office.uid);
    const second = await rack('Spare', 2);
    const big = await lab.asset('2U server', 'category-server');
    const small = await lab.asset('1U switch', 'category-network');

    expect(code(await place(big.uid, first.uid, 4, 2))).toBe('inventory-rack-bounds');
    expect((await place(big.uid, first.uid, 3, 2)).statusCode).toBe(200);
    expect(code(await place(small.uid, first.uid, 4, 1))).toBe('inventory-rack-overlap');
    expect((await place(small.uid, first.uid, 2, 1)).statusCode).toBe(200);
    expect(await getRack(first.uid)).toMatchObject({
      usedU: 3,
      largestFreeU: 1,
      free: [{ startU: 1, heightU: 1 }],
    });
    // A rack inside a location puts its equipment there.
    expect((await read(big.uid)).location).toMatchObject({ uid: office.uid });

    const shrink = await lab.call('PUT', `/api/inventory/racks/${first.uid}`, {
      name: 'Main',
      heightU: 3,
      locationUid: office.uid,
      version: first.version,
    });
    expect(code(shrink)).toBe('inventory-rack-bounds');
    expect(code(await lab.call('DELETE', `/api/inventory/racks/${first.uid}`))).toBe(
      'inventory-rack-not-empty',
    );

    expect((await place(big.uid, second.uid, 1, 2)).statusCode).toBe(200);
    expect(await getRack(first.uid)).toMatchObject({ usedU: 1, largestFreeU: 2 });
    expect(await getRack(second.uid)).toMatchObject({ usedU: 2, free: [] });
  });

  it('takes equipment only, and offers archived units back only while free', async () => {
    const room = await rack('Archive rack', 2);
    const disk = await lab.asset('Loose disk', 'category-disk');
    expect(code(await place(disk.uid, room.uid, 1))).toBe('inventory-invalid-target');
    const old = await lab.asset('Old box', 'category-server');
    await place(old.uid, room.uid, 1);
    const { version } = await read(old.uid);
    await lab.send('POST', `/api/inventory/assets/${old.uid}/retirement`, {
      version,
      mode: 'archive',
      on: '2026-01-01',
    });
    expect((await getRack(room.uid)).items).toEqual([]);
    const offer = () => lab.send<RestorePreview>('GET', `/api/inventory/assets/${old.uid}/restore`);
    expect((await offer()).rack).toMatchObject({ name: 'Archive rack', startU: 1, free: true });
    const newcomer = await lab.asset('New box', 'category-server');
    await place(newcomer.uid, room.uid, 1);
    expect((await offer()).rack).toMatchObject({ free: false });
    const current = await read(old.uid);
    const refused = await lab.call('POST', `/api/inventory/assets/${old.uid}/restore`, {
      version: current.version,
      on: '2026-01-02',
      rack: true,
      host: false,
      addresses: [],
    });
    expect(code(refused)).toBe('inventory-restore-conflict');
    expect((await getRack(room.uid)).items.map((item) => item.name)).toEqual(['New box']);
  });
});
