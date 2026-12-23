import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { INCIDENT_PHASES, PUBLIC_INCIDENT_UPDATES_MAX, type IncidentPhase } from '@homora/shared';
import { createIncidentStore } from '../incidents/index.js';
import { createMaintenanceStore } from '../maintenance/index.js';
import { createMonitorView, MONITOR_UPTIME_DAYS, type PublicUptimeChart } from '../monitor-view.js';
import type { createMeasurementGuard } from '../measurement.js';
import type { createObservationStore } from '../observations.js';

type Observations = ReturnType<typeof createObservationStore>;
type Measurement = Pick<ReturnType<typeof createMeasurementGuard>, 'current'> & {
  /** The incident of the measurer behind one monitor: Homora, or the agent that reports it. */
  currentFor?: (monitorId: number) => { startedAt: number } | null;
};
export type PublicState = 'up' | 'down' | 'unknown';
/** `unavailable`: the monitor could not measure, so no service is reported up or down. */
export type PublicMonitoring = 'ok' | 'unavailable';
export const PUBLIC_NAME_MAX = 60;
export const PUBLIC_DESCRIPTION_MAX = 160;
const ENABLED_KEY = 'public_status_enabled';
const TITLE_KEY = 'public_status_title';
const DESCRIPTION_KEY = 'public_status_description';
const CACHE_MS = 15_000;
const BAR_COUNT = 24;
const BAR_MS = 60 * 60_000;
const DAY_MS = 24 * BAR_MS;
export const PUBLIC_DAYS = MONITOR_UPTIME_DAYS;
const INCIDENT_WINDOW_MS = 30 * DAY_MS;
const INCIDENT_LIMIT = 20;
const settingRow = z.object({ value: z.string() }).strict();
const versionRow = z.object({ version: z.number() }).strict();
const publicIncidentRow = z
  .object({
    id: z.number(),
    name: z.string(),
    startedAt: z.number(),
    endedAt: z.number().nullable(),
    origin: z.string(),
  })
  .strict();
const publicUpdateRow = z
  .object({
    phase: z.string(),
    message: z.string(),
    at: z.number(),
    editedAt: z.number().nullable(),
  })
  .strict();
const publicMaintenanceRow = z
  .object({ name: z.string(), startsAt: z.number(), endsAt: z.number() })
  .strict();
const idRow = z.object({ id: z.number() }).strict();

/** The one place `monitors.is_public` is written: the UI route and approved proposals both use it. */
export function setMonitorPublic(sqlite: DatabaseSync, id: number, isPublic: boolean) {
  return (
    sqlite
      .prepare(
        'UPDATE monitors SET is_public=?, public_slug=CASE WHEN ?=1 THEN COALESCE(public_slug, ?) ELSE public_slug END WHERE id=?',
      )
      .run(isPublic ? 1 : 0, isPublic ? 1 : 0, randomBytes(16).toString('hex'), id).changes > 0
  );
}

const stateOf = (status: string, stale: boolean): PublicState =>
  stale ? 'unknown' : status === 'available' ? 'up' : status === 'unavailable' ? 'down' : 'unknown';

const time = (value: number) => new Date(value).toISOString();
const iso = (value: number | null) => (value === null ? null : time(value));

/**
 * Opt-in public status page. The payload is deliberately minimal: name, category, a coarse
 * state, a last-checked time, hourly bars, 90 daily bars, and when incidents and maintenance
 * happened. Never URLs, descriptions, addresses, latency, HTTP codes, failure reasons, maintenance
 * notes or internal ids. The one free text besides the page description is what a person wrote on
 * an incident and marked public (ADR 0044); a reported incident appears only with such an update.
 */
export function createPublicStatus(
  sqlite: DatabaseSync,
  observations: Observations,
  measurement?: Measurement,
) {
  const monitors = createMonitorView(sqlite, {
    observations,
    incidents: createIncidentStore(sqlite),
    maintenance: createMaintenanceStore(sqlite),
    measurement,
  });
  const getSetting = (key: string) =>
    settingRow
      .optional()
      .parse(sqlite.prepare('SELECT value FROM app_settings WHERE key=?').get(key))?.value;
  const setSetting = (key: string, value: string) =>
    sqlite
      .prepare(
        'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      )
      .run(key, value);
  let cache: { at: number; version: number; body: ReturnType<typeof build> } | null = null;
  const badgeCache = new Map<
    string,
    { at: number; version: number; body: { name: string; status: PublicState } }
  >();
  // An approved proposal changes visibility without this instance: its version bump drops the cache.
  const configVersion = () =>
    versionRow
      .optional()
      .parse(sqlite.prepare('SELECT version FROM config_version WHERE id=1').get())?.version ?? 0;

  const settings = () => ({
    enabled: getSetting(ENABLED_KEY) === 'true',
    title: getSetting(TITLE_KEY) ?? '',
    description: getSetting(DESCRIPTION_KEY) ?? '',
  });

  function build(now: number) {
    // While the measurer is the one failing, nothing it reported since then says anything about
    // the services: they are never shown as down, and never as up either.
    const blind = measurement?.current()?.startedAt ?? null;
    const board = monitors.list({ audience: 'public', now });
    const publicUpdates = sqlite.prepare(
      `SELECT phase,message,created_at AS at,edited_at AS editedAt FROM incident_updates
       WHERE incident_id=? AND is_public=1 ORDER BY created_at DESC,id DESC LIMIT ?`,
    );
    const incidents = sqlite
      .prepare(
        `SELECT i.id AS id,s.name AS name,i.started_at AS startedAt,i.ended_at AS endedAt,i.origin AS origin
           FROM service_incidents i JOIN monitors s ON s.id=i.service_id
           WHERE s.is_public=1 AND COALESCE(i.ended_at,?)>=?
             AND (i.origin='automatic' OR EXISTS (SELECT 1 FROM incident_updates u WHERE u.incident_id=i.id AND u.is_public=1))
           ORDER BY i.started_at DESC LIMIT ?`,
      )
      .all(now, now - INCIDENT_WINDOW_MS, INCIDENT_LIMIT);
    const listedIncidents = z
      .array(publicIncidentRow)
      .parse(incidents)
      .map((row) => ({
        name: row.name,
        startedAt: time(row.startedAt),
        endedAt: iso(row.endedAt),
        reported: row.origin === 'manual',
        updates: z
          .array(publicUpdateRow)
          .parse(publicUpdates.all(row.id, PUBLIC_INCIDENT_UPDATES_MAX))
          .flatMap((update) =>
            (INCIDENT_PHASES as readonly string[]).includes(update.phase)
              ? [
                  {
                    phase: update.phase as IncidentPhase,
                    message: update.message,
                    at: time(update.at),
                    editedAt: iso(update.editedAt),
                  },
                ]
              : [],
          ),
      }));
    const maintenance = sqlite
      .prepare(
        `SELECT s.name AS name,m.starts_at AS startsAt,m.ends_at AS endsAt
           FROM service_maintenance m JOIN monitors s ON s.id=m.service_id
           WHERE s.is_public=1 AND m.ends_at>? ORDER BY m.starts_at LIMIT 10`,
      )
      .all(now);
    const listedMaintenance = z
      .array(publicMaintenanceRow)
      .parse(maintenance)
      .map((row) => ({
        name: row.name,
        startsAt: time(row.startsAt),
        endsAt: time(row.endsAt),
        active: row.startsAt <= now,
      }));
    return {
      monitoring: (blind === null ? 'ok' : 'unavailable') as PublicMonitoring,
      incidents: listedIncidents,
      maintenance: listedMaintenance,
      title: settings().title,
      description: settings().description,
      updatedAt: new Date(now).toISOString(),
      services: board.monitors.map((row) => {
        const series: PublicUptimeChart = row.chart ?? {
          recentPct: row.uptime.recentPct,
          daysPct: row.uptime.daysPct,
          hours: [],
          days: new Map(),
          dayStart: 0,
        };
        const { hours, days, dayStart } = series;
        const start = now - BAR_COUNT * BAR_MS;
        // Each monitor is blind only while its own measurer is (ADR 0045).
        const blindHere = row.state.reason.startsWith('heartbeat-')
          ? null
          : measurement?.currentFor
            ? (measurement.currentFor(row.id)?.startedAt ?? null)
            : blind;
        return {
          name: row.name,
          category: row.category ?? '',
          uptime90: series.daysPct,
          days: Array.from({ length: PUBLIC_DAYS }, (_, index): PublicState => {
            const day = days.get(dayStart + index * DAY_MS);
            if (
              blindHere !== null &&
              dayStart + (index + 1) * DAY_MS > blindHere &&
              day &&
              day.down > 0
            )
              return 'unknown';
            return !day || day.up + day.down === 0 ? 'unknown' : day.down > 0 ? 'down' : 'up';
          }),
          status:
            blindHere === null
              ? stateOf(row.state.status, row.state.stale)
              : ('unknown' as PublicState),
          checkedAt: row.state.lastAttempt,
          uptime: series.recentPct,
          bars: Array.from({ length: BAR_COUNT }, (_, index): PublicState => {
            const bar = hours[index];
            if (
              blindHere !== null &&
              start + (index + 1) * BAR_MS > blindHere &&
              bar &&
              bar.down > 0
            )
              return 'unknown';
            return !bar || bar.up + bar.down === 0 ? 'unknown' : bar.down > 0 ? 'down' : 'up';
          }),
        };
      }),
    };
  }

  return {
    settings,
    badges() {
      return z
        .array(z.object({ id: z.number(), name: z.string(), slug: z.string() }).strict())
        .parse(
          sqlite
            .prepare(
              'SELECT id,name,public_slug AS slug FROM monitors WHERE is_public=1 AND public_slug IS NOT NULL ORDER BY name,id',
            )
            .all(),
        );
    },
    badge(slug: string, now = Date.now()) {
      if (!settings().enabled) return null;
      const record = z
        .object({ id: z.number() })
        .strict()
        .optional()
        .parse(
          sqlite.prepare('SELECT id FROM monitors WHERE is_public=1 AND public_slug=?').get(slug),
        );
      if (!record) return null;
      const version = configVersion();
      const cached = badgeCache.get(slug);
      if (cached && cached.version === version && now >= cached.at && now - cached.at <= CACHE_MS)
        return cached.body;
      const row = monitors
        .list({ audience: 'public', now })
        .monitors.find((item) => item.id === record.id);
      if (!row) return null;
      const blind = row.state.reason.startsWith('heartbeat-')
        ? null
        : measurement?.currentFor
          ? (measurement.currentFor(row.id)?.startedAt ?? null)
          : (measurement?.current()?.startedAt ?? null);
      const body = {
        name: row.name,
        status:
          blind === null ? stateOf(row.state.status, row.state.stale) : ('unknown' as PublicState),
      };
      badgeCache.set(slug, { at: now, version, body });
      return body;
    },
    /** Drops the cached page after an incident update, so visitors see it at the next request. */
    invalidate() {
      badgeCache.clear();
      cache = null;
    },
    setEnabled(enabled: boolean) {
      badgeCache.clear();
      setSetting(ENABLED_KEY, enabled ? 'true' : 'false');
      cache = null;
    },
    setTitle(title: string) {
      setSetting(TITLE_KEY, title.trim().slice(0, PUBLIC_NAME_MAX));
      cache = null;
    },
    setDescription(description: string) {
      setSetting(DESCRIPTION_KEY, description.trim().slice(0, PUBLIC_DESCRIPTION_MAX));
      cache = null;
    },
    publicIds() {
      return new Set(
        z
          .array(idRow)
          .parse(sqlite.prepare('SELECT id FROM monitors WHERE is_public=1').all())
          .map((row) => row.id),
      );
    },
    setServicePublic(id: number, isPublic: boolean) {
      const changed = setMonitorPublic(sqlite, id, isPublic);
      badgeCache.clear();
      cache = null;
      return changed;
    },
    /** Exactly what anonymous visitors receive right now; null when the page is off. */
    snapshot(now = Date.now()) {
      if (!settings().enabled) return null;
      const version = configVersion();
      if (!cache || cache.version !== version || now - cache.at > CACHE_MS || now < cache.at)
        cache = { at: now, version, body: build(now) };
      const { body } = cache;
      return body.services.length > 0 ? body : null;
    },
    /** Admin preview: same shape, even when the page is switched off or has no services. */
    preview(now = Date.now()) {
      return build(now);
    },
  };
}
