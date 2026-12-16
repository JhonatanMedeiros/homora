import type { DatabaseSync } from 'node:sqlite';
import { heartbeatStates } from './heartbeat-views/index.js';
import { z } from 'zod';
import { isDegraded, PROBES_GROUP } from '@homora/shared';
import type { ServiceStatus } from './monitor.js';
import type { createIncidentStore } from './incidents/index.js';
import type { createMaintenanceStore } from './maintenance/index.js';
import type { createMeasurementGuard } from './measurement.js';
import type { createObservationStore } from './observations.js';

/** Hourly bars on the public page, and the window of the coarse 24-hour percentage. */
const BAR_COUNT = 24;
const BAR_MS = 60 * 60_000;
const DAY_MS = 24 * BAR_MS;
/** Daily bars on the public page, and the window of the coarse 90-day percentage. */
export const MONITOR_UPTIME_DAYS = 90;

const count = z.preprocess(
  (value) => (typeof value === 'bigint' ? Number(value) : value),
  z.number(),
);
const identityRow = z
  .object({
    id: z.number(),
    name: z.string(),
    category: z.string().nullable(),
    position: z.number().nullable(),
    hasCard: z.number(),
    isPublic: z.number(),
  })
  .strict();
const checkRow = identityRow.extend({
  url: z.string().nullable(),
  allowPrivate: z.number(),
  checkInterval: z.number().nullable(),
  checkType: z.string(),
});
const settingsRow = z.object({ id: z.number(), degradedLatencyMs: z.number().nullable() }).strict();
const totalRow = z.object({ id: z.number(), up: count, down: count }).strict();
const historyPoint = z
  .object({ id: z.number(), at: z.number(), status: z.string().nullable() })
  .strict();
const dayPoint = z.object({ id: z.number(), day: z.number(), up: count, down: count }).strict();

type Identity = z.infer<typeof identityRow>;
type Observations = Pick<ReturnType<typeof createObservationStore>, 'list'>;
type Incidents = Pick<ReturnType<typeof createIncidentStore>, 'open' | 'settings'>;
type Maintenance = Pick<ReturnType<typeof createMaintenanceStore>, 'active'>;
type Measurement = Pick<ReturnType<typeof createMeasurementGuard>, 'current'>;

/** Who is asking. Public and device readers never receive check addresses or check settings. */
export type MonitorAudience = 'public' | 'device' | 'rest' | 'widget';

export type MonitorStateView = {
  status: ServiceStatus['status'];
  stale: boolean;
  reason: NonNullable<ServiceStatus['reason']>;
  lastAttempt: string | null;
  latencyMs: number | null;
  httpStatus: number | null;
};

export type MonitorUptimeView = {
  /** Share of up checks in the last 24 hours, one decimal. Null when nothing was up or down. */
  recentPct: number | null;
  /** Share of up checks in the 90-day rollup, one decimal. */
  daysPct: number | null;
};

/** Hourly and daily counts the public page turns into bars. Not signature-filtered. */
export type PublicUptimeChart = {
  recentPct: number | null;
  daysPct: number | null;
  hours: { up: number; down: number }[];
  days: Map<number, { up: number; down: number }>;
  dayStart: number;
};

export type MonitorCheckView = {
  /** Resolved target address (`monitor_targets.link_url`). Widget readers only. */
  url: string | null;
  allowPrivate: boolean;
  checkInterval: number | null;
  checkType: string;
};

export type MonitorView = {
  id: number;
  name: string;
  /** Card group. Null for a probe, except on the public page, which uses the probes label. */
  category: string | null;
  hasCard: boolean;
  isPublic: boolean;
  position: number | null;
  state: MonitorStateView;
  /** Online and slower than the saved limit. The limit itself is not returned. */
  degraded: boolean;
  /** A maintenance window is open now. Distinct from `state.reason === 'maintenance'`. */
  maintenanceWindow: boolean;
  openIncident: {
    id: number;
    startedAt: number;
    /** Failure detail. Only the widget audience receives it. */
    reason?: string;
    httpStatus?: number | null;
  } | null;
  uptime: MonitorUptimeView;
  /** Omitted for the public page and for device readers. */
  check?: MonitorCheckView;
  /** Set for the public audience so the page does not query uptime a second time. */
  chart?: PublicUptimeChart;
};

export type MonitorViewList = {
  audience: MonitorAudience;
  /** While this is set, measured failures are not evidence about the services. */
  measurement: { startedAt: number; reason: string } | null;
  monitors: MonitorView[];
};

type ListedState = ServiceStatus & { stale?: boolean };

const emptyState = (): MonitorStateView => ({
  status: 'unknown',
  stale: false,
  reason: 'unchecked',
  lastAttempt: null,
  latencyMs: null,
  httpStatus: null,
});

const pct = (up: number, down: number) =>
  up + down > 0 ? Math.round((up / (up + down)) * 1000) / 10 : null;

const toState = (row: ListedState | undefined): MonitorStateView =>
  row
    ? {
        status: row.status,
        stale: row.stale === true,
        reason: row.reason ?? 'unchecked',
        lastAttempt: row.lastAttempt,
        latencyMs: row.latencyMs ?? null,
        httpStatus: row.httpStatus ?? null,
      }
    : emptyState();

/** A monitor the caller already holds. Widget readers pass the live source instead of re-reading SQL. */
export type MonitorRosterEntry = {
  id: number;
  name: string;
  category?: string | null;
  position?: number | null;
  hasCard?: boolean;
  isPublic?: boolean;
  url?: string | null;
  allowPrivate?: boolean;
  checkInterval?: number | null;
  checkType?: string;
};

type CheckIdentity = z.infer<typeof checkRow>;
type Prepared = ReturnType<DatabaseSync['prepare']>;
type Sql = (key: string, text: string) => Prepared;

const IDENTITY_SQL = `SELECT m.id AS id, m.name AS name, s.category AS category, s.position AS position,
      s.id IS NOT NULL AS hasCard, m.is_public AS isPublic
      FROM monitors m LEFT JOIN services s ON s.id = m.id ORDER BY m.id`;
const PUBLIC_IDENTITY_SQL = `SELECT m.id AS id, m.name AS name, COALESCE(s.category, ?) AS category, s.position AS position,
      s.id IS NOT NULL AS hasCard, m.is_public AS isPublic
      FROM monitors m LEFT JOIN services s ON s.id = m.id
      WHERE m.is_public = 1 ORDER BY s.id IS NOT NULL, category, s.position, m.name`;
const CHECK_SQL = `SELECT t.id AS id, t.name AS name, s.category AS category, s.position AS position,
      s.id IS NOT NULL AS hasCard, t.is_public AS isPublic,
      t.link_url AS url, t.allow_private AS allowPrivate, t.check_interval AS checkInterval,
      t.check_type AS checkType
      FROM monitor_targets t LEFT JOIN services s ON s.id = t.id ORDER BY t.id`;
const SETTINGS_SQL =
  'SELECT service_id AS id, degraded_latency_ms AS degradedLatencyMs FROM service_monitor_settings';
const RECENT_SQL = `SELECT h.service_id AS id,
      SUM(json_extract(h.observation,'$.status') = 'available') AS up,
      SUM(json_extract(h.observation,'$.status') = 'unavailable') AS down
      FROM service_observation_history h
      WHERE h.observed_at >= ? AND h.observed_at <= ? GROUP BY h.service_id`;
const DAY_SQL = `SELECT r.service_id AS id, SUM(r.up) AS up, SUM(r.down) AS down
      FROM service_uptime_rollup r WHERE r.hour >= ? GROUP BY r.service_id`;
const HISTORY_SQL = `SELECT h.service_id AS id, h.observed_at AS at, json_extract(h.observation,'$.status') AS status
      FROM service_observation_history h JOIN monitors s ON s.id = h.service_id
      WHERE s.is_public = 1 AND h.observed_at >= ? AND h.observed_at <= ?`;
const DAYS_SQL = `SELECT r.service_id AS id, (r.hour / ${DAY_MS}) * ${DAY_MS} AS day, SUM(r.up) AS up, SUM(r.down) AS down
      FROM service_uptime_rollup r JOIN monitors s ON s.id = r.service_id
      WHERE s.is_public = 1 AND r.hour >= ? GROUP BY r.service_id, day`;

type MonitorViewDeps = {
  observations?: Observations;
  incidents: Incidents;
  maintenance?: Maintenance;
  measurement?: Measurement;
  /** Live states. When omitted, the persisted observation list is the state. */
  states?: () => Record<number, ListedState>;
};

type MonitorListOptions = {
  audience: MonitorAudience;
  now?: number;
  /**
   * Limits REST to monitors with or without a card. Ignored for the public page (public
   * monitors only) and for devices (cards only).
   */
  cards?: boolean;
  states?: Record<number, ListedState>;
  /** Replaces the identity query. Widget readers pass the monitoring source. */
  roster?: readonly MonitorRosterEntry[];
};

type PictureContext = {
  audience: MonitorAudience;
  listed: Record<number, ListedState> | null;
  observed: Map<number, ListedState>;
  heartbeat: Map<number, ListedState>;
  limits: Map<number, { degradedLatencyMs: number | null }>;
  open: ReturnType<Incidents['open']>;
  windows: Set<number>;
  uptime: ((id: number) => MonitorUptimeView) | null;
  chart: ((id: number) => PublicUptimeChart) | null;
};

const emptyBars = (): { up: number; down: number }[] =>
  Array.from({ length: BAR_COUNT }, () => ({ up: 0, down: 0 }));

function statementCache(db: DatabaseSync): Sql {
  const cache = new Map<string, Prepared>();
  return (key, text) => {
    const found = cache.get(key);
    if (found) return found;
    const statement = db.prepare(text);
    cache.set(key, statement);
    return statement;
  };
}

function rosterRow(entry: MonitorRosterEntry): CheckIdentity {
  return {
    id: entry.id,
    name: entry.name,
    category: entry.category ?? null,
    position: entry.position ?? null,
    hasCard: entry.hasCard ? 1 : 0,
    isPublic: entry.isPublic ? 1 : 0,
    url: entry.url ?? null,
    allowPrivate: entry.allowPrivate ? 1 : 0,
    checkInterval: entry.checkInterval ?? null,
    checkType: entry.checkType ?? '',
  };
}

function asCheck(row: Identity): CheckIdentity {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    position: row.position,
    hasCard: row.hasCard,
    isPublic: row.isPublic,
    url: null,
    allowPrivate: 0,
    checkInterval: null,
    checkType: '',
  };
}

function rowsFor(sql: Sql, options: MonitorListOptions): CheckIdentity[] {
  if (options.roster) return options.roster.map((entry) => rosterRow(entry));
  if (options.audience === 'public') {
    return z
      .array(identityRow)
      .parse(sql('public', PUBLIC_IDENTITY_SQL).all(PROBES_GROUP))
      .map((row) => asCheck(row));
  }
  if (options.audience === 'widget') return z.array(checkRow).parse(sql('checks', CHECK_SQL).all());
  return z
    .array(identityRow)
    .parse(sql('identities', IDENTITY_SQL).all())
    .map((row) => asCheck(row));
}

function selectedRows(rows: CheckIdentity[], options: MonitorListOptions): CheckIdentity[] {
  if (options.roster !== undefined) return rows;
  return rows.filter((row) => {
    if (options.audience === 'device') return row.hasCard === 1;
    if (options.cards !== undefined) return (row.hasCard === 1) === options.cards;
    return true;
  });
}

function observedStates(
  listed: Record<number, ListedState> | null,
  deps: MonitorViewDeps,
  now: number,
) {
  return new Map((listed ? [] : (deps.observations?.list(now) ?? [])).map((row) => [row.id, row]));
}

// Widgets decide degraded from their own threshold map and treat maintenance as a snapshot
// reason. They must not query those tables: their tests, and a source-only roster, may not
// have them. The coarse uptime percentage is also the wrong one for widgets.
function limitsOf(sql: Sql, audience: MonitorAudience) {
  if (audience === 'widget') return new Map<number, { degradedLatencyMs: number | null }>();
  return new Map(
    z
      .array(settingsRow)
      .parse(sql('settings', SETTINGS_SQL).all())
      .map((row) => [row.id, { degradedLatencyMs: row.degradedLatencyMs }]),
  );
}

function windowsOf(audience: MonitorAudience, maintenance: Maintenance | undefined, now: number) {
  if (audience === 'widget' || !maintenance) return new Set<number>();
  return new Set(maintenance.active(now).keys());
}

function uptimeOf(sql: Sql, now: number) {
  const recent = new Map(
    z
      .array(totalRow)
      .parse(sql('recent', RECENT_SQL).all(now - BAR_COUNT * BAR_MS, now))
      .map((row) => [row.id, pct(row.up, row.down)]),
  );
  const dayStart = Math.floor(now / DAY_MS) * DAY_MS - (MONITOR_UPTIME_DAYS - 1) * DAY_MS;
  const days = new Map(
    z
      .array(totalRow)
      .parse(sql('dayTotals', DAY_SQL).all(dayStart))
      .map((row) => [row.id, pct(row.up, row.down)]),
  );
  return (id: number): MonitorUptimeView => ({
    recentPct: recent.get(id) ?? null,
    daysPct: days.get(id) ?? null,
  });
}

function collectHours(points: z.infer<typeof historyPoint>[], start: number) {
  const hours = new Map<number, { up: number; down: number }[]>();
  for (const point of points) {
    const bars = hours.get(point.id) ?? emptyBars();
    hours.set(point.id, bars);
    const bar = bars[Math.min(BAR_COUNT - 1, Math.floor((point.at - start) / BAR_MS))];
    if (!bar) continue;
    if (point.status === 'available') bar.up += 1;
    else if (point.status === 'unavailable') bar.down += 1;
  }
  return hours;
}

function collectDays(rows: z.infer<typeof dayPoint>[]) {
  const days = new Map<number, Map<number, { up: number; down: number }>>();
  for (const row of rows) {
    const byDay = days.get(row.id) ?? new Map();
    days.set(row.id, byDay);
    byDay.set(row.day, { up: row.up, down: row.down });
  }
  return days;
}

function chartFor(
  id: number,
  hours: Map<number, { up: number; down: number }[]>,
  days: Map<number, Map<number, { up: number; down: number }>>,
  dayStart: number,
): PublicUptimeChart {
  const series = hours.get(id) ?? emptyBars();
  const byDay = days.get(id) ?? new Map();
  const recentUp = series.reduce((sum, bar) => sum + bar.up, 0);
  const recentDown = series.reduce((sum, bar) => sum + bar.down, 0);
  let daysUp = 0;
  let daysDown = 0;
  for (const day of byDay.values()) {
    daysUp += day.up;
    daysDown += day.down;
  }
  return {
    recentPct: pct(recentUp, recentDown),
    daysPct: pct(daysUp, daysDown),
    hours: series,
    days: byDay,
    dayStart,
  };
}

function chartsOf(sql: Sql, now: number) {
  const start = now - BAR_COUNT * BAR_MS;
  const hours = collectHours(
    z.array(historyPoint).parse(sql('history', HISTORY_SQL).all(start, now)),
    start,
  );
  const dayStart = Math.floor(now / DAY_MS) * DAY_MS - (MONITOR_UPTIME_DAYS - 1) * DAY_MS;
  const days = collectDays(z.array(dayPoint).parse(sql('publicDays', DAYS_SQL).all(dayStart)));
  return (id: number) => chartFor(id, hours, days, dayStart);
}

function openIncidentOf(
  incident: ReturnType<Incidents['open']>[number] | undefined,
  audience: MonitorAudience,
): MonitorView['openIncident'] {
  if (!incident) return null;
  const open: NonNullable<MonitorView['openIncident']> = {
    id: incident.id,
    startedAt: incident.startedAt,
  };
  if (audience === 'widget') {
    open.reason = incident.reason;
    open.httpStatus = incident.httpStatus;
  }
  return open;
}

function attachCheck(picture: MonitorView, row: CheckIdentity) {
  if (row.url === undefined || row.checkType === undefined) return;
  picture.check = {
    url: row.url,
    allowPrivate: Boolean(row.allowPrivate),
    checkInterval: row.checkInterval ?? null,
    checkType: row.checkType,
  };
}

function toPicture(row: CheckIdentity, context: PictureContext): MonitorView {
  const state = toState(
    context.heartbeat.get(row.id) ?? context.listed?.[row.id] ?? context.observed.get(row.id),
  );
  const series = context.chart?.(row.id);
  const picture: MonitorView = {
    id: row.id,
    name: row.name,
    category: row.category,
    hasCard: row.hasCard === 1,
    isPublic: row.isPublic === 1,
    position: row.position,
    state,
    degraded: isDegraded(context.limits.get(row.id), state.status, state.latencyMs),
    maintenanceWindow: context.windows.has(row.id),
    openIncident: openIncidentOf(context.open[row.id], context.audience),
    uptime: series ?? context.uptime?.(row.id) ?? { recentPct: null, daysPct: null },
  };
  if (series) picture.chart = series;
  if (context.audience === 'widget') attachCheck(picture, row);
  return picture;
}

function listMonitors(
  db: DatabaseSync,
  sql: Sql,
  deps: MonitorViewDeps,
  options: MonitorListOptions,
): MonitorViewList {
  const now = options.now ?? Date.now();
  const audience = options.audience;
  const rows = selectedRows(rowsFor(sql, options), options);
  const listed = options.states ?? deps.states?.() ?? null;
  const current = deps.measurement?.current() ?? null;
  const context: PictureContext = {
    audience,
    listed,
    observed: observedStates(listed, deps, now),
    heartbeat:
      options.roster && !options.roster.some((row) => row.checkType === 'heartbeat')
        ? new Map()
        : heartbeatStates(db, now),
    limits: limitsOf(sql, audience),
    open: deps.incidents.open(),
    windows: windowsOf(audience, deps.maintenance, now),
    uptime: audience === 'public' || audience === 'widget' ? null : uptimeOf(sql, now),
    chart: audience === 'public' ? chartsOf(sql, now) : null,
  };
  return {
    audience,
    measurement: current ? { startedAt: current.startedAt, reason: current.reason } : null,
    monitors: rows.map((row) => toPicture(row, context)),
  };
}

/**
 * One picture of every monitor: identity, current state, the open automatic incident and a coarse
 * uptime summary. Channels project it into the DTO they already return. Check columns are selected
 * only for the widget audience, which already sees targets.
 */
export function createMonitorView(db: DatabaseSync, deps: MonitorViewDeps) {
  // Prepared on first use. Widget tests, and the widget path itself, never touch identity SQL:
  // their roster is the monitoring source, which can name a target the tables do not.
  const sql = statementCache(db);
  return {
    list(options: MonitorListOptions): MonitorViewList {
      return listMonitors(db, sql, deps, options);
    },
  };
}

export type MonitorViewStore = ReturnType<typeof createMonitorView>;
