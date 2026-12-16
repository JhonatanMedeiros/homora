import type { DatabaseSync } from 'node:sqlite';
import { desc } from 'drizzle-orm';
import type { EnergyPreviewInput, EnergyReport, EnergyRow, EnergyTotals } from '@homora/contracts';
import { inventoryReadings, inventoryTariffs, syncDatabase } from '@homora/db';
import {
  computeEnergy,
  COST_SCALE,
  currencyDigits,
  dayNumber,
  ENERGY_SCALE,
  INVENTORY_LIMITS,
  scaled,
  type ConsumptionChange,
  type EnergyResult,
} from '@homora/shared';
import { countedDays, coveredBy, energyData, type EnergyData } from './energy-counting.js';
import { fixed } from './energy-records.js';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';

type Sum = Pick<EnergyResult, 'energy' | 'cost'>;

/** Exact amounts are added first and rounded once. */
function totalsOf(results: readonly Sum[]): EnergyTotals {
  let energy = 0n;
  const cost = new Map<string, bigint>();
  for (const result of results) {
    energy += result.energy;
    for (const [currency, amount] of result.cost)
      cost.set(currency, (cost.get(currency) ?? 0n) + amount);
  }
  return {
    kWh: scaled(energy, ENERGY_SCALE, 3),
    costs: [...cost]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, amount]) => ({
        currency,
        amount: scaled(amount, COST_SCALE, currencyDigits(currency)),
      })),
  };
}

function requirePeriod({ from, to }: { from: string; to: string }) {
  const days = dayNumber(to) - dayNumber(from);
  if (days < 0 || days >= INVENTORY_LIMITS.energyPeriodDays)
    throw new InventoryError('inventory-invalid');
  return { from, to };
}

const rates = (db: DatabaseSync) => syncDatabase(db).select().from(inventoryTariffs).all();

const changes = (data: EnergyData, assetId: number): ConsumptionChange[] =>
  data.consumption.filter((entry) => entry.assetId === assetId);

export function energyReport(db: DatabaseSync, query: { from: string; to: string }): EnergyReport {
  const period = requirePeriod(query);
  const data = energyData(db);
  const tariffs = rates(db);
  // The latest meter reading of each record, shown beside the estimate and never mixed into it.
  const measured = new Map<number, { readOn: string; watts: string }>();
  for (const reading of syncDatabase(db)
    .select()
    .from(inventoryReadings)
    .orderBy(desc(inventoryReadings.readOn), desc(inventoryReadings.id))
    .all())
    if (!measured.has(reading.assetId))
      measured.set(reading.assetId, {
        readOn: reading.readOn,
        watts: String(reading.wattsMilli / 1000),
      });
  const listed = [...data.assets.values()]
    // Equipment with nothing typed is listed as missing data; parts only when they have some.
    .filter(
      (asset) =>
        asset.kind === 'equipment' ||
        measured.has(asset.id) ||
        data.consumption.some((entry) => entry.assetId === asset.id),
    )
    .filter(
      (asset) =>
        (!asset.endedOn || asset.endedOn >= period.from) &&
        (asset.lifecycle !== 'planned' ||
          data.consumption.some((entry) => entry.assetId === asset.id)),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const computed = listed.map((asset) => ({
    asset,
    result: computeEnergy({
      period,
      consumption: changes(data, asset.id),
      rates: tariffs,
      active: countedDays(data, asset.id),
    }),
  }));
  const rows = computed.map(({ asset, result }): EnergyRow => {
    const { kWh, costs } = totalsOf([result]);
    return {
      assetUid: asset.uid,
      name: asset.name,
      kind: asset.kind,
      kWh,
      costs,
      countedDays: result.countedDays,
      missingDays: result.missingDays,
      unpricedDays: result.unpricedDays,
      includedIn: asset.kind === 'component' ? coveredBy(data, asset.id) : null,
      measured: measured.get(asset.id) ?? null,
    };
  });
  return { ...period, rows, total: totalsOf(computed.map((item) => item.result)) };
}

/** What a different draw would have cost over the period. Nothing is stored. */
export function energyPreview(db: DatabaseSync, input: EnergyPreviewInput) {
  const period = requirePeriod(input);
  const asset = assetRow(db, input.assetUid);
  const data = energyData(db);
  const tariffs = rates(db);
  const active = countedDays(data, asset.id);
  const run = (consumption: ConsumptionChange[]) =>
    totalsOf([computeEnergy({ period, consumption, rates: tariffs, active })]);
  return {
    current: run(changes(data, asset.id)),
    proposed: run([
      {
        effectiveFrom: period.from,
        wattsMilli: fixed(input.watts, 3),
        hoursCenti: fixed(input.hours, 2, 2400),
        currency: input.currency,
      },
    ]),
  };
}
