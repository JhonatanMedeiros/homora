import { inventorySectionSchema } from '@homora/contracts';
import type { ImportDocument, ImportIssue } from './types.js';

/** Reads the `inventory` of a file whole: one field out of shape leaves all of it out. */
export function parseInventory(raw: unknown, document: ImportDocument, issues: ImportIssue[]) {
  if (raw === undefined) return;
  const parsed = inventorySectionSchema.safeParse(raw);
  if (parsed.success) document.inventory = parsed.data;
  // The path names a field, never a value of the file.
  else
    issues.push({
      path: ['inventory', ...(parsed.error.issues[0]?.path.slice(0, 2) ?? [])].join('.'),
      code: 'inventory-invalid',
      severity: 'error',
    });
}
