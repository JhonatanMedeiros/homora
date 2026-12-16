import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AssetEnergy, EnergyReport, EnergyRow } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeAll(async () => {
  lab = await inventoryApp();
});
afterAll(() => lab.close());

const tariff = (rate: string, effectiveFrom: string, currency = 'BRL') =>
  lab.send('PUT', '/api/inventory/energy/tariffs', { currency, effectiveFrom, rate });
const use = (uid: string, effectiveFrom: string, watts: string | null, more: object = {}) =>
  lab.send<AssetEnergy>('PUT', `/api/inventory/assets/${uid}/consumption`, {
    effectiveFrom,
    watts,
    hours: '24',
    currency: 'BRL',
    ...more,
  });
const report = (from: string, to: string) =>
  lab.send<EnergyReport>('GET', `/api/inventory/energy/report?from=${from}&to=${to}`);
const row = (data: EnergyReport, uid: string) =>
  data.rows.find((item) => item.assetUid === uid) as EnergyRow;

const current = async (uid: string) =>
  (await lab.send<{ version: number }>('GET', `/api/inventory/assets/${uid}`)).version;
const retire = async (uid: string, on: string, mode: 'retire' | 'archive' = 'retire') =>
  lab.send('POST', `/api/inventory/assets/${uid}/retirement`, {
    version: await current(uid),
    mode,
    on,
  });
const restore = async (uid: string, on: string) =>
  lab.send('POST', `/api/inventory/assets/${uid}/restore`, {
    version: await current(uid),
    on,
    rack: false,
    host: false,
    addresses: [],
  });
const comparison = (uid: string, from: string, to: string) =>
  lab.send<{ current: { kWh: number; costs: { amount: number }[] } }>(
    'POST',
    '/api/inventory/energy/preview',
    { assetUid: uid, from, to, watts: '100', hours: '24', currency: 'BRL' },
  );

describe('energy', () => {
  it('gives 72 kWh and 64.80 for 100 W, 24 h, 30 days at 0.90', async () => {
    await tariff('0,90', '2026-01-01');
    const nas = await lab.asset('Metered NAS');
    await use(nas.uid, '2026-01-01', '100');
    const month = await report('2026-04-01', '2026-04-30');
    expect(row(month, nas.uid)).toMatchObject({
      kWh: 72,
      costs: [{ currency: 'BRL', amount: 64.8 }],
      countedDays: 30,
      missingDays: 0,
      unpricedDays: 0,
    });
    expect(month.total).toEqual({ kWh: 72, costs: [{ currency: 'BRL', amount: 64.8 }] });
  });

  it('keeps effective dates for rates and consumption, and tells missing from zero', async () => {
    const box = await lab.asset('Changing box', 'category-server');
    const off = await lab.asset('Powered off', 'category-server');
    const empty = await lab.asset('No figures', 'category-server');
    await use(box.uid, '2026-04-11', '100');
    await use(box.uid, '2026-04-21', '50');
    await use(off.uid, '2026-04-01', '0');
    await tariff('1.00', '2026-04-21');
    const data = await report('2026-04-01', '2026-04-30');
    // Ten unknown days, ten at 100 W and 0.90, ten at 50 W and 1.00.
    expect(row(data, box.uid)).toMatchObject({
      kWh: 36,
      costs: [{ currency: 'BRL', amount: 33.6 }],
      missingDays: 10,
    });
    expect(row(data, off.uid)).toMatchObject({ kWh: 0, missingDays: 0 });
    expect(row(data, empty.uid)).toMatchObject({ kWh: 0, missingDays: 30 });
  });

  it('never adds a part on top of the device that contains it', async () => {
    const server = await lab.asset('Server with disk', 'category-server');
    const disk = await lab.asset('Its disk', 'category-disk');
    await use(disk.uid, '2026-05-01', '10');
    const loose = await report('2026-05-01', '2026-05-10');
    expect(row(loose, disk.uid)).toMatchObject({ kWh: 0, countedDays: 0 });
    await lab.send('POST', `/api/inventory/assets/${disk.uid}/move`, {
      version: disk.version,
      hostUid: server.uid,
      on: '2026-05-01',
    });
    const bare = await report('2026-05-01', '2026-05-10');
    expect(row(bare, disk.uid)).toMatchObject({ kWh: 2.4, includedIn: null });
    await use(server.uid, '2026-05-06', '100');
    const covered = await report('2026-05-01', '2026-05-10');
    expect(row(covered, disk.uid)).toMatchObject({
      kWh: 1.2,
      includedIn: 'Server with disk',
    });
    expect(row(covered, server.uid)).toMatchObject({ kWh: 12 });
  });

  it('keeps currencies apart and shows meter readings beside the estimate', async () => {
    const pi = await lab.asset('Foreign Pi', 'category-mini-pc');
    await tariff('0.20', '2026-01-01', 'USD');
    await use(pi.uid, '2026-06-01', '5', { currency: 'USD' });
    await lab.send('POST', `/api/inventory/assets/${pi.uid}/readings`, {
      readOn: '2026-06-02',
      watts: '7,5',
    });
    const june = await report('2026-06-01', '2026-06-30');
    expect(june.total.costs.map((cost) => cost.currency)).toEqual(['BRL', 'USD']);
    expect(row(june, pi.uid)).toMatchObject({
      kWh: 3.6,
      measured: { readOn: '2026-06-02', watts: '7.5' },
    });
  });

  it('previews savings without storing, and refuses impossible input', async () => {
    const nas = await lab.asset('Previewed NAS');
    await use(nas.uid, '2026-07-01', '100');
    const preview = await lab.send<{ current: { kWh: number }; proposed: { kWh: number } }>(
      'POST',
      '/api/inventory/energy/preview',
      {
        assetUid: nas.uid,
        from: '2026-07-01',
        to: '2026-07-10',
        watts: '40',
        hours: '24',
        currency: 'BRL',
      },
    );
    expect([preview.current.kWh, preview.proposed.kWh]).toEqual([24, 9.6]);
    const stored = await lab.send<AssetEnergy>('GET', `/api/inventory/assets/${nas.uid}/energy`);
    expect(stored.consumption).toHaveLength(1);
    const hours = await lab.call('PUT', `/api/inventory/assets/${nas.uid}/consumption`, {
      effectiveFrom: '2026-07-02',
      watts: '10',
      hours: '24.01',
      currency: 'BRL',
    });
    expect(hours.json()).toMatchObject({ code: 'inventory-invalid' });
    expect(
      (await lab.call('GET', '/api/inventory/energy/report?from=2026-02-01&to=2026-01-01'))
        .statusCode,
    ).toBe(400);
  });
});

describe('energy while out of use', () => {
  it('counts 20 days, 48 kWh and BRL 43.20 when retirement and restoration split a 30-day period', async () => {
    await tariff('0,90', '2026-08-01');
    const nas = await lab.asset('Retired NAS');
    await use(nas.uid, '2026-08-01', '100');
    // Days 1 to 10 in use, 11 to 20 retired, 21 to 30 back in use.
    await retire(nas.uid, '2026-08-10');
    await restore(nas.uid, '2026-08-21');
    const month = await report('2026-08-01', '2026-08-30');
    expect(row(month, nas.uid)).toMatchObject({
      kWh: 48,
      costs: [{ currency: 'BRL', amount: 43.2 }],
      countedDays: 20,
      missingDays: 0,
    });
    // The comparison draws the same days as the report.
    const compared = await comparison(nas.uid, '2026-08-01', '2026-08-30');
    expect([compared.current.kWh, compared.current.costs[0]!.amount]).toEqual([48, 43.2]);
  });

  it('counts nothing for a period entirely inside the retired interval', async () => {
    const nas = await lab.asset('Retired NAS two');
    await use(nas.uid, '2026-08-01', '100');
    await retire(nas.uid, '2026-08-10');
    await restore(nas.uid, '2026-08-21');
    const inside = await report('2026-08-11', '2026-08-20');
    expect(row(inside, nas.uid)).toMatchObject({ kWh: 0, countedDays: 0, missingDays: 0 });
  });

  it('counts only the days in use for a period crossing one boundary', async () => {
    const nas = await lab.asset('Restored NAS');
    await use(nas.uid, '2026-08-01', '100');
    await retire(nas.uid, '2026-08-10');
    await restore(nas.uid, '2026-08-21');
    // Only 21 to 25 are in use: the restoration day counts.
    const crossing = await report('2026-08-18', '2026-08-25');
    expect(row(crossing, nas.uid)).toMatchObject({
      kWh: 12,
      costs: [{ currency: 'BRL', amount: 10.8 }],
      countedDays: 5,
    });
  });

  it('keeps every interval apart with several retirement and restoration cycles', async () => {
    await tariff('0,90', '2026-09-01');
    const nas = await lab.asset('Flapping NAS');
    await use(nas.uid, '2026-09-01', '100');
    await retire(nas.uid, '2026-09-10');
    await restore(nas.uid, '2026-09-15');
    await retire(nas.uid, '2026-09-20');
    await restore(nas.uid, '2026-09-25');
    // In use 1 to 10, 15 to 20 and 25 to 30: 22 days.
    const month = await report('2026-09-01', '2026-09-30');
    expect(row(month, nas.uid)).toMatchObject({
      kWh: 52.8,
      costs: [{ currency: 'BRL', amount: 47.52 }],
      countedDays: 22,
    });
  });

  it('refuses a restoration before the day it stopped, and a retirement before the day it came back', async () => {
    const nas = await lab.asset('Dated NAS');
    await use(nas.uid, '2026-10-01', '100');
    await retire(nas.uid, '2026-10-10');
    const early = await lab.call('POST', `/api/inventory/assets/${nas.uid}/restore`, {
      version: await current(nas.uid),
      on: '2026-10-09',
      rack: false,
      host: false,
      addresses: [],
    });
    expect(early.json()).toMatchObject({ code: 'inventory-date-order' });
    await restore(nas.uid, '2026-10-15');
    const late = await lab.call('POST', `/api/inventory/assets/${nas.uid}/retirement`, {
      version: await current(nas.uid),
      mode: 'retire',
      on: '2026-10-12',
    });
    expect(late.json()).toMatchObject({ code: 'inventory-date-order' });
  });
});

describe('report totals while out of use', () => {
  // A lab of its own for each test: the shared one has other devices counting in the same months.
  let alone: InventoryApp;
  beforeEach(async () => {
    alone = await inventoryApp();
  });
  afterEach(() => alone.close());

  const send = <T = Record<string, never>>(
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    body?: object,
  ) => alone.send<T>(method, url, body);
  const version = async (uid: string) =>
    (await send<{ version: number }>('GET', `/api/inventory/assets/${uid}`)).version;
  const period = (from: string, to: string) =>
    send<EnergyReport>('GET', `/api/inventory/energy/report?from=${from}&to=${to}`);

  it('totals 48 kWh and BRL 43.20 for the issue example', async () => {
    await send('PUT', '/api/inventory/energy/tariffs', {
      currency: 'BRL',
      effectiveFrom: '2026-08-01',
      rate: '0,90',
    });
    const nas = await alone.asset('Example NAS');
    await send('PUT', `/api/inventory/assets/${nas.uid}/consumption`, {
      effectiveFrom: '2026-08-01',
      watts: '100',
      hours: '24',
      currency: 'BRL',
    });
    await send('POST', `/api/inventory/assets/${nas.uid}/retirement`, {
      version: await version(nas.uid),
      mode: 'retire',
      on: '2026-08-10',
    });
    await send('POST', `/api/inventory/assets/${nas.uid}/restore`, {
      version: await version(nas.uid),
      on: '2026-08-21',
      rack: false,
      host: false,
      addresses: [],
    });
    const month = await period('2026-08-01', '2026-08-30');
    expect(month.total).toEqual({ kWh: 48, costs: [{ currency: 'BRL', amount: 43.2 }] });
  });

  it('totals 52.8 kWh and BRL 47.52 across several cycles', async () => {
    await send('PUT', '/api/inventory/energy/tariffs', {
      currency: 'BRL',
      effectiveFrom: '2026-09-01',
      rate: '0,90',
    });
    const nas = await alone.asset('Flapping total NAS');
    await send('PUT', `/api/inventory/assets/${nas.uid}/consumption`, {
      effectiveFrom: '2026-09-01',
      watts: '100',
      hours: '24',
      currency: 'BRL',
    });
    const cycle = async (path: 'retirement' | 'restore', on: string) =>
      send('POST', `/api/inventory/assets/${nas.uid}/${path}`, {
        version: await version(nas.uid),
        ...(path === 'retirement'
          ? { mode: 'retire' }
          : { rack: false, host: false, addresses: [] }),
        on,
      });
    await cycle('retirement', '2026-09-10');
    await cycle('restore', '2026-09-15');
    await cycle('retirement', '2026-09-20');
    await cycle('restore', '2026-09-25');
    const month = await period('2026-09-01', '2026-09-30');
    expect(month.total).toEqual({ kWh: 52.8, costs: [{ currency: 'BRL', amount: 47.52 }] });
  });
});
