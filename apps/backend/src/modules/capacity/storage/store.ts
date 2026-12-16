import type { DatabaseSync } from 'node:sqlite';
import { registerCapacitySeries, type CapacitySeriesInput } from './store-series.js';
import { cancelCapacityPending, configureCapacityRule } from './store-rules.js';
import { capacityHistory, markCapacityUnavailable, observeCapacity } from './store-observations.js';
import type { CapacityPolicy } from '../thresholds.js';

/** All writes remain bound to the same SQLite connection and transactional stores. */
export function createCapacityStore(sqlite: DatabaseSync) {
  return {
    register: (input: CapacitySeriesInput) => registerCapacitySeries(sqlite, input),
    configure: (seriesId: string, policy: CapacityPolicy, now: number) =>
      configureCapacityRule(sqlite, seriesId, policy, now),
    observe: (seriesId: string, point: Parameters<typeof observeCapacity>[2]) =>
      observeCapacity(sqlite, seriesId, point),
    markUnavailable: (seriesId: string, at: number) =>
      markCapacityUnavailable(sqlite, seriesId, at),
    cancelPending: (seriesId: string) => cancelCapacityPending(sqlite, seriesId),
    history: (seriesId: string, from: number, to: number, limit?: number) =>
      capacityHistory(sqlite, seriesId, from, to, limit),
  };
}
