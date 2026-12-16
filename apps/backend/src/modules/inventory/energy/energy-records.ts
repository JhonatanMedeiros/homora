/** The typed inputs of energy estimates, kept with the date each one applies from. */
import type { DatabaseSync } from 'node:sqlite';
import { count, desc, eq } from 'drizzle-orm';
import type {
  AssetEnergy,
  ConsumptionInput,
  ReadingInput,
  Tariff,
  TariffInput,
} from '@homora/contracts';
import {
  inventoryConsumption,
  inventoryReadings,
  inventoryTariffs,
  syncDatabase,
} from '@homora/db';
import { fromMinorUnits, INVENTORY_LIMITS, isCurrencyCode, toMinorUnits } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';

const tariffs = inventoryTariffs;
const consumption = inventoryConsumption;
const readings = inventoryReadings;

/** Decimal text as a whole number of `10^-digits`, refused when it does not fit. */
export function fixed(text: string, digits: number, max = Number.MAX_SAFE_INTEGER) {
  const value = toMinorUnits(text.replace(',', '.'), digits);
  if (value === null || value > max) throw new InventoryError('inventory-invalid');
  return value;
}

/** The same number as typed, without trailing zeros. */
export const plain = (value: number, digits: number) =>
  fromMinorUnits(value, digits).replace(/\.?0+$/u, '') || '0';

function knownCurrency(code: string) {
  if (!isCurrencyCode(code)) throw new InventoryError('inventory-invalid');
  return code;
}

export function listTariffs(db: DatabaseSync): Tariff[] {
  return syncDatabase(db)
    .select()
    .from(tariffs)
    .orderBy(tariffs.currency, desc(tariffs.effectiveFrom))
    .all()
    .map((row) => ({
      id: row.id,
      currency: row.currency,
      effectiveFrom: row.effectiveFrom,
      rate: plain(row.rateMicro, 6),
      note: row.note,
    }));
}

/** One rate per currency and date: saving the same date again corrects it. */
export function setTariff(db: DatabaseSync, input: TariffInput) {
  atomically(db, () => {
    const store = syncDatabase(db);
    const held = store.select({ n: count() }).from(tariffs).get()?.n ?? 0;
    if (held >= INVENTORY_LIMITS.energyEntries) throw new InventoryError('inventory-limit');
    const values = { rateMicro: fixed(input.rate, 6), note: input.note };
    store
      .insert(tariffs)
      .values({
        ...values,
        currency: knownCurrency(input.currency),
        effectiveFrom: input.effectiveFrom,
      })
      .onConflictDoUpdate({ target: [tariffs.currency, tariffs.effectiveFrom], set: values })
      .run();
  });
}

function removed(rows: readonly unknown[]) {
  if (rows.length === 0) throw new InventoryError('inventory-not-found');
}

export const removeTariff = (db: DatabaseSync, id: number) =>
  removed(syncDatabase(db).delete(tariffs).where(eq(tariffs.id, id)).returning().all());
export const removeConsumption = (db: DatabaseSync, id: number) =>
  removed(syncDatabase(db).delete(consumption).where(eq(consumption.id, id)).returning().all());
export const removeReading = (db: DatabaseSync, id: number) =>
  removed(syncDatabase(db).delete(readings).where(eq(readings.id, id)).returning().all());

export function assetEnergy(db: DatabaseSync, uid: string): AssetEnergy {
  const asset = assetRow(db, uid);
  const store = syncDatabase(db);
  return {
    consumption: store
      .select()
      .from(consumption)
      .where(eq(consumption.assetId, asset.id))
      .orderBy(desc(consumption.effectiveFrom))
      .all()
      .map((row) => ({
        id: row.id,
        effectiveFrom: row.effectiveFrom,
        watts: row.wattsMilli === null ? null : plain(row.wattsMilli, 3),
        hours: row.hoursCenti === null ? null : plain(row.hoursCenti, 2),
        currency: row.currency,
        note: row.note,
      })),
    readings: store
      .select()
      .from(readings)
      .where(eq(readings.assetId, asset.id))
      .orderBy(desc(readings.readOn), desc(readings.id))
      .all()
      .map((row) => ({
        id: row.id,
        readOn: row.readOn,
        watts: plain(row.wattsMilli, 3),
        note: row.note,
      })),
  };
}

function requireEnergyRoom(
  db: DatabaseSync,
  table: typeof consumption | typeof readings,
  assetId: number,
) {
  const held =
    syncDatabase(db).select({ n: count() }).from(table).where(eq(table.assetId, assetId)).get()
      ?.n ?? 0;
  if (held >= INVENTORY_LIMITS.energyEntries) throw new InventoryError('inventory-limit');
}

export function setConsumption(db: DatabaseSync, uid: string, input: ConsumptionInput) {
  return atomically(db, () => {
    const asset = assetRow(db, uid);
    if (asset.archivedAt !== null) throw new InventoryError('inventory-archived');
    requireEnergyRoom(db, consumption, asset.id);
    const values = {
      wattsMilli: input.watts === null ? null : fixed(input.watts, 3),
      hoursCenti: input.hours === null ? null : fixed(input.hours, 2, 2400),
      currency: input.currency === null ? null : knownCurrency(input.currency),
      note: input.note,
    };
    syncDatabase(db)
      .insert(consumption)
      .values({ ...values, assetId: asset.id, effectiveFrom: input.effectiveFrom })
      .onConflictDoUpdate({
        target: [consumption.assetId, consumption.effectiveFrom],
        set: values,
      })
      .run();
    return assetEnergy(db, uid);
  });
}

export function addReading(db: DatabaseSync, uid: string, input: ReadingInput) {
  return atomically(db, () => {
    const asset = assetRow(db, uid);
    if (asset.archivedAt !== null) throw new InventoryError('inventory-archived');
    requireEnergyRoom(db, readings, asset.id);
    syncDatabase(db)
      .insert(readings)
      .values({
        assetId: asset.id,
        readOn: input.readOn,
        wattsMilli: fixed(input.watts, 3),
        note: input.note,
      })
      .run();
    return assetEnergy(db, uid);
  });
}
