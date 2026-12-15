import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { InventoryImportPreview, ImportRow } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeAll(async () => {
  lab = await inventoryApp();
});
afterAll(() => lab.close());

const preview = (rows: Partial<ImportRow>[]) =>
  lab.send<InventoryImportPreview>('POST', '/api/inventory/import/preview', { rows });
const apply = (rows: Partial<ImportRow>[], fingerprint: string, includeDuplicates = false) =>
  lab.call('POST', '/api/inventory/import/apply', { rows, fingerprint, includeDuplicates });
const names = () =>
  lab.sqlite
    .prepare('SELECT name FROM inventory_assets ORDER BY name')
    .all()
    .map((row) => row.name);

describe('CSV import', () => {
  it('writes nothing while one row is wrong', async () => {
    const rows = [
      { name: 'Good', category: 'nas' },
      { name: 'Bad', category: 'Nowhere', location: 'Attic', amount: '10', purchaseDate: '1/2' },
    ];
    const seen = await preview(rows);
    expect(seen.rows.map((row) => row.status)).toEqual(['create', 'invalid']);
    expect(seen.rows[1]!.invalid.sort()).toEqual([
      'category',
      'currency',
      'location',
      'purchaseDate',
    ]);
    const refused = await apply(rows, seen.fingerprint);
    expect(refused.json()).toMatchObject({ code: 'inventory-import-invalid' });
    expect(names()).toEqual([]);
  });

  it('keeps values as text and does not double them when the file is read again', async () => {
    const rows = [
      { name: '=HYPERLINK("x")', category: 'server', serial: 'SN-1' },
      { name: 'Disk', category: 'disk', amount: '10.50', currency: 'brl' },
      { name: 'Copy', category: 'server', serial: 'sn-1' },
    ];
    const first = await preview(rows);
    expect(first.rows.map((row) => row.status)).toEqual(['create', 'create', 'duplicate']);
    expect(first.rows[2]!.duplicateOf).toBeNull();
    expect((await apply(rows, first.fingerprint)).json()).toEqual({ created: 2, skipped: 1 });
    expect(names()).toEqual(['=HYPERLINK("x")', 'Disk']);

    expect((await apply(rows, first.fingerprint)).statusCode).toBe(409);
    const again = await preview(rows);
    expect(again.rows.map((row) => row.status)).toEqual(['duplicate', 'duplicate', 'duplicate']);
    expect(again.rows[0]!.duplicateOf).toMatchObject({ name: '=HYPERLINK("x")' });
    expect((await apply(rows, again.fingerprint)).json()).toEqual({ created: 0, skipped: 3 });
    expect(names()).toHaveLength(2);
    expect((await apply(rows, again.fingerprint, true)).json()).toEqual({ created: 3, skipped: 0 });
  });
});
