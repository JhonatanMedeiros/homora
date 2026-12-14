import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Asset, AssetHistory, DeletionImpact, RestorePreview } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeAll(async () => {
  lab = await inventoryApp();
});
afterAll(() => lab.close());

const url = (uid: string, action = '') => `/api/inventory/assets/${uid}${action}`;
const read = (uid: string) => lab.send<Asset>('GET', url(uid));
const history = (uid: string) => lab.send<AssetHistory>('GET', url(uid, '/history'));
const move = async (uid: string, hostUid: string | null, on: string, more: object = {}) => {
  const { version } = await read(uid);
  return lab.call('POST', url(uid, '/move'), { version, hostUid, on, ...more });
};
const retire = async (uid: string, mode: 'archive' | 'retire', on: string) => {
  const { version } = await read(uid);
  return lab.send<Asset>('POST', url(uid, '/retirement'), { version, mode, on });
};
const code = (response: { json: () => unknown }) => (response.json() as { code: string }).code;

describe('installed parts', () => {
  it('installs, replaces and returns parts, keeping both histories', async () => {
    const nas = await lab.asset('NAS');
    const old = await lab.asset('Old disk', 'category-disk');
    const spare = await lab.asset('Spare disk', 'category-disk');
    expect((await move(old.uid, nas.uid, '2026-01-10', { slot: 'Bay 1' })).statusCode).toBe(200);
    expect(code(await move(spare.uid, nas.uid, '2026-02-01', { slot: 'Bay 1' }))).toBe(
      'inventory-slot-taken',
    );
    const replaced = await move(spare.uid, nas.uid, '2026-02-01', { replacesUid: old.uid });
    expect(replaced.json()).toMatchObject({ installedIn: { uid: nas.uid } });
    expect((await read(old.uid)).installedIn).toBeNull();
    const stays = (await history(nas.uid)).installations;
    expect(stays.map((stay) => [stay.component.name, stay.slot, stay.removedOn])).toEqual([
      ['Spare disk', 'Bay 1', null],
      ['Old disk', 'Bay 1', '2026-02-01'],
    ]);
    expect((await history(old.uid)).installations).toHaveLength(1);
  });

  it('refuses cycles, invalid targets, equipment and impossible dates', async () => {
    const host = await lab.asset('Host');
    const card = await lab.asset('Card', 'category-expansion-card');
    const chip = await lab.asset('Chip', 'category-memory');
    await move(card.uid, host.uid, '2026-03-01');
    await move(chip.uid, card.uid, '2026-03-02');
    expect(code(await move(card.uid, chip.uid, '2026-03-03'))).toBe('inventory-cycle');
    expect(code(await move(card.uid, card.uid, '2026-03-03'))).toBe('inventory-cycle');
    expect(code(await move(host.uid, card.uid, '2026-03-03'))).toBe('inventory-invalid-target');
    expect(code(await move(chip.uid, host.uid, '2026-03-01'))).toBe('inventory-date-order');
    expect(code(await move(chip.uid, host.uid, '2999-01-01'))).toBe('inventory-date-order');
    const stale = await lab.call('POST', url(chip.uid, '/move'), {
      version: 1,
      hostUid: null,
      on: '2026-03-04',
    });
    expect(code(stale)).toBe('inventory-conflict');
    expect((await read(chip.uid)).installedIn).toMatchObject({ uid: card.uid });
  });
});

describe('maintenance', () => {
  it('records an intervention, the parts and the next review', async () => {
    const nas = await lab.asset('Serviced NAS');
    const disk = await lab.asset('Failed disk', 'category-disk');
    const recorded = await lab.send<AssetHistory>('POST', url(nas.uid, '/maintenance'), {
      performedOn: '2026-04-01',
      summary: 'Disk replaced',
      nextReview: '2026-05-01',
      partUids: [disk.uid],
      otherParts: ['SATA cable'],
    });
    expect(recorded.maintenance[0]).toMatchObject({
      summary: 'Disk replaced',
      parts: [
        { uid: disk.uid, name: 'Failed disk' },
        { uid: null, name: 'SATA cable' },
      ],
    });
    expect(await read(nas.uid)).toMatchObject({ nextReview: '2026-05-01' });
    const listed = await lab.send<{ total: number }>(
      'GET',
      '/api/inventory/assets?maintenance=overdue&today=2026-06-01',
    );
    expect(listed.total).toBe(1);
  });
});

describe('archive, restore and delete', () => {
  it('keeps installed parts, frees the part slot and offers it back only while free', async () => {
    const nas = await lab.asset('Archived NAS');
    const disk = await lab.asset('Kept disk', 'category-disk');
    await move(disk.uid, nas.uid, '2026-01-01', { slot: 'Bay 1' });
    await retire(nas.uid, 'archive', '2026-02-01');
    expect((await read(disk.uid)).installedIn).toMatchObject({ uid: nas.uid });
    expect(code(await move(disk.uid, nas.uid, '2026-02-02', { slot: 'Bay 2' }))).toBe(
      'inventory-archived',
    );

    await retire(disk.uid, 'archive', '2026-03-01');
    const preview = await lab.send<RestorePreview>('GET', url(disk.uid, '/restore'));
    expect(preview.host).toMatchObject({ name: 'Archived NAS', free: false });
    const { version } = await read(disk.uid);
    const refused = await lab.call('POST', url(disk.uid, '/restore'), {
      version,
      on: '2026-03-02',
      rack: false,
      host: true,
      addresses: [],
    });
    expect(code(refused)).toBe('inventory-restore-conflict');
    expect(await read(disk.uid)).toMatchObject({ archived: true, installedIn: null });
    const restored = await lab.send<Asset>('POST', url(disk.uid, '/restore'), {
      version,
      on: '2026-03-02',
      rack: false,
      host: false,
      addresses: [],
    });
    expect(restored).toMatchObject({ archived: false, installedIn: null });
  });

  it('brings a retired record back as active', async () => {
    const pi = await lab.asset('Retired Pi');
    expect(await retire(pi.uid, 'retire', '2026-01-01')).toMatchObject({ lifecycle: 'retired' });
    const { version } = await read(pi.uid);
    const restored = await lab.send<Asset>('POST', url(pi.uid, '/restore'), {
      version,
      on: '2026-01-02',
      rack: false,
      host: false,
      addresses: [],
    });
    expect(restored.lifecycle).toBe('active');
  });

  it('deletes only the confirmed picture, after parts are detached', async () => {
    const nas = await lab.asset('Doomed NAS');
    const disk = await lab.asset('Survivor disk', 'category-disk');
    const impact = () => lab.send<DeletionImpact>('GET', url(nas.uid, '/deletion'));
    const before = await impact();
    await move(disk.uid, nas.uid, '2026-01-01');
    const stale = await lab.call('POST', url(nas.uid, '/delete'), {
      fingerprint: before.fingerprint,
    });
    expect(code(stale)).toBe('inventory-confirmation');
    const blocked = await lab.call('POST', url(nas.uid, '/delete'), {
      fingerprint: (await impact()).fingerprint,
    });
    expect(code(blocked)).toBe('inventory-has-components');
    await move(disk.uid, null, '2026-01-02');
    await lab.send('POST', url(nas.uid, '/delete'), { fingerprint: (await impact()).fingerprint });
    expect((await lab.call('GET', url(nas.uid))).statusCode).toBe(404);
    expect((await history(disk.uid)).installations[0]).toMatchObject({
      host: { uid: null, name: 'Doomed NAS' },
      removedOn: '2026-01-02',
    });
  });
});
