/** Reads one spreadsheet row as a record. A reference that does not resolve is never invented. */
import type { DatabaseSync } from 'node:sqlite';
import { assetInputSchema, IMPORT_FIELDS, type AssetInput } from '@homora/contracts';
import type { ImportField, ImportRow } from '@homora/contracts';
import { currencyDigits, isCurrencyCode, toMinorUnits } from '@homora/shared';
import { listCategories } from './places/index.js';
import { listLocations } from './places/index.js';

const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('en') === b.trim().toLocaleLowerCase('en');

/** A place is named alone when that is unambiguous, or by its path: `Home > Office`. */
function placeUid(places: ReturnType<typeof listLocations>, wanted: string) {
  const parts = wanted.split('>').map((part) => part.trim());
  const found = places.filter((place) =>
    parts.length === 1 ? same(place.name, parts[0]!) : same(place.path.join('>'), parts.join('>')),
  );
  return found.length === 1 ? found[0]!.uid : null;
}

export type ReadRow = { input: AssetInput | null; invalid: ImportField[] };

export function rowReader(db: DatabaseSync) {
  const categories = listCategories(db);
  const places = listLocations(db);
  return (row: ImportRow): ReadRow => {
    const invalid = new Set<ImportField>();
    const wanted = row.category.trim();
    const category = categories.find(
      (held) =>
        held.uid === wanted ||
        (held.key !== null && same(held.key, wanted)) ||
        (held.name !== '' && same(held.name, wanted)),
    );
    if (!category) invalid.add('category');
    const locationUid = row.location.trim() ? placeUid(places, row.location) : null;
    if (row.location.trim() && !locationUid) invalid.add('location');
    const amount = row.amount.trim() || null;
    const currency = row.currency.trim().toUpperCase() || null;
    if (currency && !isCurrencyCode(currency)) invalid.add('currency');
    if (amount && !currency) invalid.add('currency');
    const priced = amount && currency && isCurrencyCode(currency);
    if (priced && toMinorUnits(amount, currencyDigits(currency)) === null) invalid.add('amount');
    const { category: _, location: __, ...plain } = row;
    const parsed = assetInputSchema.safeParse({
      ...plain,
      categoryUid: category?.uid ?? 'none',
      locationUid,
      amount,
      currency,
      purchaseDate: row.purchaseDate.trim() || null,
      warrantyUntil: row.warrantyUntil.trim() || null,
      lifecycle: row.lifecycle.trim().toLowerCase() || 'active',
    });
    for (const issue of parsed.error?.issues ?? []) {
      const field = IMPORT_FIELDS.find((name) => name === issue.path[0]);
      if (field) invalid.add(field);
    }
    return {
      input: parsed.success && invalid.size === 0 ? parsed.data : null,
      invalid: [...invalid],
    };
  };
}
