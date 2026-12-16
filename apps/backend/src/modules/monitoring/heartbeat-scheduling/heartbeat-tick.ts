import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, gt, lte } from 'drizzle-orm';
import { heartbeats, serviceMaintenance, syncDatabase } from '@homora/db';
import { heartbeatScheduleSchema } from '@homora/contracts';
import { nextHeartbeatOccurrence } from './heartbeat-schedule.js';
import { materializeHeartbeatOccurrences } from '../heartbeat-ingestion/index.js';
import {
  readHeartbeatState,
  shiftHeartbeatRuns,
  writeHeartbeatState,
} from '../heartbeat-ingestion/index.js';
import { expireHeartbeat } from './heartbeat-state.js';
import { reconcileHeartbeatIncident } from '../heartbeat-ingestion/index.js';
import type { IncidentTransition } from '../incidents/index.js';

type Config = typeof heartbeats.$inferSelect;
type Window = { startsAt: number; endsAt: number };
type TickResult = { caughtUp: boolean; suspended: boolean; transitions: IncidentTransition[] };

function configOf(db: DatabaseSync, id: number): Config {
  const config = syncDatabase(db)
    .select()
    .from(heartbeats)
    .where(eq(heartbeats.monitorId, id))
    .get();
  if (!config) throw new Error('Heartbeat not found');
  return config;
}

/** Merge touching windows too, so the scheduler does not create a deadline between them. */
function maintenanceWindows(
  db: DatabaseSync,
  monitorId: number,
  since: number,
  now: number,
): Window[] {
  const rows = syncDatabase(db)
    .select({ startsAt: serviceMaintenance.startsAt, endsAt: serviceMaintenance.endsAt })
    .from(serviceMaintenance)
    .where(
      and(
        eq(serviceMaintenance.serviceId, monitorId),
        gt(serviceMaintenance.endsAt, since),
        lte(serviceMaintenance.startsAt, now),
      ),
    )
    .orderBy(asc(serviceMaintenance.startsAt))
    .all();
  const merged: Window[] = [];
  for (const row of rows) {
    const last = merged.at(-1);
    if (last && row.startsAt <= last.endsAt) last.endsAt = Math.max(last.endsAt, row.endsAt);
    else merged.push({ ...row });
  }
  return merged;
}

function evaluateUntil(
  db: DatabaseSync,
  config: Config,
  at: number,
  transitions: IncidentTransition[],
): boolean {
  const { caughtUp } = materializeHeartbeatOccurrences(db, config, at);
  const state = readHeartbeatState(db, config.monitorId, config.generation);
  const next = expireHeartbeat(state, at);
  writeHeartbeatState(db, config.monitorId, state, next, at);
  const transition = reconcileHeartbeatIncident(db, config.monitorId, next.conditions, at);
  if (transition) transitions.push(transition);
  return caughtUp;
}

function resumeAfterMaintenance(db: DatabaseSync, config: Config, end: number) {
  const orm = syncDatabase(db);
  const duration = end - (config.maintenanceSince ?? end);
  shiftHeartbeatRuns(db, config.monitorId, duration);
  const schedule = heartbeatScheduleSchema.parse(JSON.parse(config.schedule));
  orm
    .update(heartbeats)
    .set({
      generation: config.generation + 1,
      activatedAt: end,
      evaluatedAt: end,
      nextAt: nextHeartbeatOccurrence(schedule, end),
      lastScheduledAt: null,
      maintenanceSince: null,
      maintenanceUntil: null,
    })
    .where(eq(heartbeats.monitorId, config.monitorId))
    .run();
}

/** Caller serializes the tick with event ingestion inside a transaction. */
export function advanceHeartbeat(db: DatabaseSync, monitorId: number, now: number): TickResult {
  const transitions: IncidentTransition[] = [];
  let config = configOf(db, monitorId);
  if (!config.enabled) return { caughtUp: true, suspended: true, transitions };
  if (now < config.evaluatedAt) throw new Error('Clock moved backwards');
  const since = config.maintenanceSince ?? config.evaluatedAt;
  const windows = maintenanceWindows(db, monitorId, since - 1, now);
  for (const window of windows) {
    if (window.endsAt <= config.evaluatedAt && config.maintenanceSince === null) continue;
    if (config.maintenanceSince === null) {
      const start = Math.max(window.startsAt, config.evaluatedAt);
      if (!evaluateUntil(db, config, start, transitions))
        return { caughtUp: false, suspended: false, transitions };
      syncDatabase(db)
        .update(heartbeats)
        .set({ evaluatedAt: start, maintenanceSince: start, maintenanceUntil: window.endsAt })
        .where(eq(heartbeats.monitorId, monitorId))
        .run();
      config = configOf(db, monitorId);
    }
    if (now < window.endsAt) {
      syncDatabase(db)
        .update(heartbeats)
        .set({ evaluatedAt: now, maintenanceUntil: window.endsAt })
        .where(eq(heartbeats.monitorId, monitorId))
        .run();
      return { caughtUp: true, suspended: true, transitions };
    }
    resumeAfterMaintenance(db, config, window.endsAt);
    config = configOf(db, monitorId);
  }
  // A window may have been shortened or removed after the previous tick.
  if (config.maintenanceSince !== null) {
    resumeAfterMaintenance(db, config, Math.min(config.maintenanceUntil ?? now, now));
    config = configOf(db, monitorId);
  }
  if (!evaluateUntil(db, config, now, transitions))
    return { caughtUp: false, suspended: false, transitions };
  syncDatabase(db)
    .update(heartbeats)
    .set({ evaluatedAt: now })
    .where(eq(heartbeats.monitorId, monitorId))
    .run();
  return { caughtUp: true, suspended: false, transitions };
}
