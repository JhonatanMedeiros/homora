/** Reading a spreadsheet in the browser. The server validates every value again. */
import { IMPORT_FIELDS, type ImportField, type ImportRow } from '@homora/contracts';
import { ASSET_LIFECYCLES, INVENTORY_LIMITS } from '@homora/shared';
import { parseCsv, toCsv } from '@homora/utils';
import { t } from '@/i18n/index';
import { lifecycleName } from '../labels';

export const IMPORT_FILE_LIMIT = 512 * 1024;

export type ImportTable = { headers: string[]; rows: string[][] };
/** The column of the file that fills each field; absent when none does. */
export type ImportMapping = Partial<Record<ImportField, number>>;
type CategoryName = { uid: string; name: string };

export const fieldName = (field: ImportField) => t(`inventory.import.field.${field}`);
const folded = (text: string) => text.trim().toLocaleLowerCase();

export function readTable(text: string): ImportTable | null {
  const parsed = parseCsv(text, INVENTORY_LIMITS.importRows + 1);
  const [headers, ...rows] = parsed ?? [];
  return headers && rows.length > 0 ? { headers, rows } : null;
}

export function guessMapping(headers: readonly string[]) {
  const mapping: ImportMapping = {};
  for (const field of IMPORT_FIELDS) {
    const found = headers.findIndex((header) =>
      [field, fieldName(field)].some((name) => folded(name) === folded(header)),
    );
    if (found >= 0) mapping[field] = found;
  }
  return mapping;
}

/** Categories and lifecycles written as the interface shows them become their identifiers. */
export function buildRows(
  table: ImportTable,
  mapping: ImportMapping,
  categories: readonly CategoryName[],
): ImportRow[] {
  return table.rows.map((cells) => {
    const value = (field: ImportField) => cells[mapping[field] ?? -1] ?? '';
    const category = categories.find((held) => folded(held.name) === folded(value('category')));
    const lifecycle = ASSET_LIFECYCLES.find(
      (held) => folded(lifecycleName(held)) === folded(value('lifecycle')),
    );
    return {
      ...(Object.fromEntries(IMPORT_FIELDS.map((field) => [field, value(field)])) as ImportRow),
      category: category?.uid ?? value('category'),
      lifecycle: lifecycle ?? value('lifecycle'),
    };
  });
}

export function downloadTemplate(exampleCategory: string) {
  const example: Partial<Record<ImportField, string>> = {
    name: t('inventory.import.exampleName'),
    category: exampleCategory,
    lifecycle: lifecycleName('active'),
  };
  const csv = toCsv([
    IMPORT_FIELDS.map((field) => fieldName(field)),
    IMPORT_FIELDS.map((field) => example[field] ?? ''),
  ]);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'homora-inventory-template.csv';
  link.click();
  URL.revokeObjectURL(url);
}
