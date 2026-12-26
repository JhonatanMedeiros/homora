import { houseFloorsSchema, inventorySectionSchema } from '@homora/contracts';
import { isRecord } from '@homora/utils';
import type { ImportDocument, ImportIssue } from './types.js';

/**
 * Reads the `inventory` of a file whole: one field out of shape leaves all of it out. The floor
 * plan is the exception: it is a drawing over the records, so one that cannot be taken is left out
 * alone. The size of the file was limited before it was parsed.
 */
export function parseInventory(raw: unknown, document: ImportDocument, issues: ImportIssue[]) {
  if (raw === undefined) return;
  const { house, ...records } = isRecord(raw) ? raw : {};
  const parsed = inventorySectionSchema.safeParse(isRecord(raw) ? records : raw);
  // The path names a field, never a value of the file.
  if (!parsed.success) {
    issues.push({
      path: ['inventory', ...(parsed.error.issues[0]?.path.slice(0, 2) ?? [])].join('.'),
      code: 'inventory-invalid',
      severity: 'error',
    });
    return;
  }
  document.inventory = parsed.data;
  if (house === undefined) return;
  const plan = houseFloorsSchema.safeParse(house);
  if (plan.success) document.inventory = { ...parsed.data, house: plan.data };
  else
    issues.push({ path: 'inventory.house', code: 'inventory-house-invalid', severity: 'warning' });
}
