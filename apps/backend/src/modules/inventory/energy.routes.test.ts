import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetEnergy, EnergyReport, EnergyRow } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';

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
