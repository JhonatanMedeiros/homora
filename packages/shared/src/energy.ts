/**
 * Estimated energy and cost from typed values with effective dates. All arithmetic is integer
 * (milliwatts, hundredths of an hour, millionths of a currency unit) and rounds once, at the end.
 */
import { dayNumber } from './inventory.js';

/** What an asset typically draws from a date on. A null value is unknown, not zero. */
export type ConsumptionChange = {
  effectiveFrom: string;
  wattsMilli: number | null;
  hoursCenti: number | null;
  currency: string | null;
};
export type RateChange = { currency: string; effectiveFrom: string; rateMicro: number };
/** Days on which something applies, both ends included. */
export type DayRange = { from: number; to: number };

export type EnergyInput = {
  period: { from: string; to: string };
  consumption: readonly ConsumptionChange[];
  rates: readonly RateChange[];
  /** Days inside the period on which the asset counts at all; the whole period when omitted. */
  active?: readonly DayRange[];
};

export type EnergyResult = {
  /** Milliwatt-hundredth-hours; divide by 1e8 for kWh. Exact, so results can be summed. */
  energy: bigint;
  /** Cost per currency in energy units times millionths; divide by 1e14 for currency. */
  cost: Map<string, bigint>;
  /** Days with no watts or hours recorded. */
  missingDays: number;
  /** Days with consumption but no rate in force. */
  unpricedDays: number;
  countedDays: number;
};

export const ENERGY_SCALE = 100_000_000n;
export const COST_SCALE = ENERGY_SCALE * 1_000_000n;

const latest = <T extends { effectiveFrom: string }>(entries: readonly T[], day: number) => {
  let found: T | undefined;
  for (const entry of entries)
    if (
      dayNumber(entry.effectiveFrom) <= day &&
      (!found || entry.effectiveFrom > found.effectiveFrom)
    )
      found = entry;
  return found;
};

/** The period cut at every date where something changes, so each piece is uniform. */
function segments(input: EnergyInput, from: number, to: number) {
  const cuts = new Set<number>([from, to + 1]);
  for (const entry of [...input.consumption, ...input.rates]) {
    const day = dayNumber(entry.effectiveFrom);
    if (day > from && day <= to) cuts.add(day);
  }
  for (const range of input.active ?? []) {
    if (range.from > from && range.from <= to) cuts.add(range.from);
    if (range.to >= from && range.to < to) cuts.add(range.to + 1);
  }
  const points = [...cuts].sort((a, b) => a - b);
  return points.slice(0, -1).map((start, index) => ({ start, end: points[index + 1]! }));
}

export function computeEnergy(input: EnergyInput): EnergyResult {
  const from = dayNumber(input.period.from);
  const to = dayNumber(input.period.to);
  const result: EnergyResult = {
    energy: 0n,
    cost: new Map(),
    missingDays: 0,
    unpricedDays: 0,
    countedDays: 0,
  };
  if (to < from) return result;
  for (const { start, end } of segments(input, from, to)) {
    if (input.active && !input.active.some((range) => start >= range.from && start <= range.to))
      continue;
    const days = end - start;
    result.countedDays += days;
    const use = latest(input.consumption, start);
    if (!use || use.wattsMilli === null || use.hoursCenti === null) {
      result.missingDays += days;
      continue;
    }
    const energy = BigInt(use.wattsMilli) * BigInt(use.hoursCenti) * BigInt(days);
    result.energy += energy;
    const rate = use.currency
      ? latest(
          input.rates.filter((entry) => entry.currency === use.currency),
          start,
        )
      : undefined;
    if (!rate) {
      result.unpricedDays += days;
      continue;
    }
    result.cost.set(
      rate.currency,
      (result.cost.get(rate.currency) ?? 0n) + energy * BigInt(rate.rateMicro),
    );
  }
  return result;
}

/** Rounds half up to `digits` decimals and returns an ordinary number for display. */
export function scaled(value: bigint, scale: bigint, digits: number): number {
  const factor = 10n ** BigInt(digits);
  return Number((value * factor * 2n + scale) / (scale * 2n)) / Number(factor);
}
