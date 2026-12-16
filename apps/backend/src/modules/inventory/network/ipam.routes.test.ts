import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { InventoryAddress, InventoryNetwork, SubnetDetail } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeAll(async () => {
  lab = await inventoryApp();
});
afterAll(() => lab.close());

const code = (response: { json: () => unknown }) => (response.json() as { code: string }).code;
const networks = async () =>
  (await lab.send<{ networks: InventoryNetwork[] }>('GET', '/api/inventory/networks')).networks;
const network = async (name: string) => {
  await lab.send('POST', '/api/inventory/networks', { name });
  return (await networks()).find((item) => item.name === name)!;
};
const subnet = (networkUid: string, name: string, cidr: string, more: object = {}) =>
  lab.call('POST', `/api/inventory/networks/${networkUid}/subnets`, { name, cidr, ...more });
const subnetUid = async (name: string) =>
  (await networks()).flatMap((item) => item.subnets).find((item) => item.name === name)!.uid;
const record = (uid: string, address: string, more: object = {}) =>
  lab.call('POST', '/api/inventory/addresses', {
    subnetUid: uid,
    address,
    status: 'reserved',
    ...more,
  });

describe('subnets', () => {
  it('refuses overlaps inside a context and allows them between contexts', async () => {
    const home = await network('Home');
    const lab2 = await network('Isolated lab');
    expect((await subnet(home.uid, 'LAN', '192.0.2.77/24')).statusCode).toBe(201);
    expect(code(await subnet(home.uid, 'Half', '192.0.2.128/25'))).toBe('inventory-subnet-overlap');
    expect(code(await subnet(home.uid, 'Bad', '192.0.2.0'))).toBe('inventory-invalid-address');
    expect(
      code(await subnet(home.uid, 'Gateway', '198.51.100.0/24', { gateway: '192.0.2.1' })),
    ).toBe('inventory-outside-subnet');
    expect((await subnet(lab2.uid, 'Bench', '192.0.2.0/24')).statusCode).toBe(201);
    const [first] = (await networks()).find((item) => item.name === 'Home')!.subnets;
    expect(first).toMatchObject({
      cidr: '192.0.2.0/24',
      usable: '254',
      alsoIn: ['Isolated lab · Bench'],
    });
  });

  it('normalizes addresses, rejects conflicts and reports gaps as unrecorded', async () => {
    const lan = await subnetUid('LAN');
    const nas = await lab.asset('Addressed NAS');
    expect((await record(lan, '192.0.2.10', { assetUid: nas.uid })).statusCode).toBe(201);
    expect((await record(lan, '192.0.2.11', { assetUid: nas.uid })).statusCode).toBe(201);
    expect((await record(lan, '192.0.2.20', { label: 'printer' })).statusCode).toBe(201);
    expect(code(await record(lan, '192.0.2.10'))).toBe('inventory-address-conflict');
    expect(code(await record(lan, '192.0.2.0'))).toBe('inventory-invalid-address');
    expect(code(await record(lan, '198.51.100.4'))).toBe('inventory-outside-subnet');
    expect(code(await record(lan, '192.0.2.010'))).toBe('inventory-invalid-address');
    // The same address in another context is not a conflict.
    expect((await record(await subnetUid('Bench'), '192.0.2.10')).statusCode).toBe(201);
    const detail = await lab.send<SubnetDetail>('GET', `/api/inventory/subnets/${lan}`);
    expect(detail.subnet).toMatchObject({ recorded: 3, percent: 1.2 });
    expect(detail.unrecorded).toEqual([
      { from: '192.0.2.1', to: '192.0.2.9', size: '9' },
      { from: '192.0.2.12', to: '192.0.2.19', size: '8' },
      { from: '192.0.2.21', to: '192.0.2.254', size: '234' },
    ]);
    const shrink = await lab.call('PUT', `/api/inventory/subnets/${lan}`, {
      name: 'LAN',
      cidr: '192.0.2.0/28',
      version: detail.subnet.version,
    });
    expect(code(shrink)).toBe('inventory-outside-subnet');
    expect(code(await lab.call('DELETE', `/api/inventory/subnets/${lan}`))).toBe(
      'inventory-network-not-empty',
    );
  });

  it('handles very large IPv6 subnets without enumerating them', async () => {
    const v6 = await network('Six');
    await subnet(v6.uid, 'Wide', '2001:DB8::/32');
    const uid = await subnetUid('Wide');
    const created = await record(uid, '2001:db8:0:0:0:0:0:1');
    expect((created.json() as InventoryAddress).address).toBe('2001:db8::1');
    expect(code(await record(uid, '2001:db8::0001'))).toBe('inventory-address-conflict');
    const detail = await lab.send<SubnetDetail>('GET', `/api/inventory/subnets/${uid}`);
    expect(detail.subnet.percent).toBeNull();
    expect(detail.subnet.usable).toBe(String(1n << 96n));
  });

  it('releases on archive and offers back only addresses still unused', async () => {
    const lan = await subnetUid('LAN');
    const box = await lab.asset('Addressed box', 'category-server');
    await record(lan, '192.0.2.50', { assetUid: box.uid, status: 'assigned' });
    const current = await lab.send<{ version: number }>('GET', `/api/inventory/assets/${box.uid}`);
    await lab.send('POST', `/api/inventory/assets/${box.uid}/retirement`, {
      version: current.version,
      mode: 'archive',
      on: '2026-01-01',
    });
    const offer = () =>
      lab.send<{ addresses: { uid: string; free: boolean }[] }>(
        'GET',
        `/api/inventory/assets/${box.uid}/restore`,
      );
    expect((await offer()).addresses).toMatchObject([{ free: true }]);
    await record(lan, '192.0.2.50', { label: 'reassigned' });
    expect((await offer()).addresses).toMatchObject([{ free: false }]);
  });
});
