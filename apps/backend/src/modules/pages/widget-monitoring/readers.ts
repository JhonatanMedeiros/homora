import type { DatabaseSync } from 'node:sqlite';
import { CHECK_INTERVAL_DEFAULT } from '@homora/shared';
import {
  type availabilityRanges,
  isHomePrivateHost,
  monitoringState,
  monitoringIncidentReasons,
  orderMonitoringProblems,
  type MonitoringCounts,
  type monitoringSources,
} from '@homora/widgets';
import {
  certificateReading,
  createMonitorView,
  isConnectivityReference,
  referenceKind,
  resolveCheckTarget,
  serviceSignature,
  UPTIME_MIN_CHECKS,
  uptimeSummarizerOf,
  type createDegradedSince,
  type createMonitoringSource,
  type createServiceMonitor,
  type createIncidentStore,
  type createMeasurementGuard,
  type createObservationStore,
  type MonitorView,
  type MonitorRosterEntry,
} from '../../monitoring/index.js';
import { monitoringSourceSchemas } from '@homora/contracts';

const MAX_REFERENCES = 20;

const {
  availability: availabilitySchema,
  certificates: certificatesSchema,
  connectivity: connectivitySchema,
  incidents: incidentsSchema,
  latency: latencySchema,
  maintenance: maintenanceSchema,
  problems: problemsSchema,
  serviceTargets: serviceTargetsSchema,
  summary: summarySchema,
} = monitoringSourceSchemas;
import { createWidgetMonitoringStore } from './store.js';

const safeReasons = new Set([
  'no-response',
  'not-found',
  'error-status',
  'unexpected-status',
  'content-mismatch',
  'cert-expired',
  'cert-invalid',
  'cert-expiring',
]);

export type MonitoringSourceKind = keyof typeof monitoringSources;

export type MonitoringQuery = {
  limit: number;
  days: number;
  /** Raw filters: names as JSON for incidents, maintenance and certificates, otherwise ids. */
  groups?: string;
  pages?: string;
  groupNames: string[];
  pageNames: string[];
  minimumMinutes: number;
  includeDegraded: boolean;
  target?: string;
  range: (typeof availabilityRanges)[number];
};

export type WidgetMonitoringDependencies = {
  db: DatabaseSync;
  source: ReturnType<typeof createMonitoringSource>;
  monitor: ReturnType<typeof createServiceMonitor>;
  incidents: ReturnType<typeof createIncidentStore>;
  measurement: Pick<ReturnType<typeof createMeasurementGuard>, 'current'>;
  degradedSince?: Pick<ReturnType<typeof createDegradedSince>, 'since'>;
  caHash?: () => string | undefined;
  heartbeatRoster?: () => MonitorRosterEntry[];
  observations?: Pick<ReturnType<typeof createObservationStore>, 'latency' | 'lastValidLatency'>;
};

const attemptOf = (value: string | null | undefined) => {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const isStale = (checkInterval: number | null, lastAttempt: number | null, now: number) =>
  lastAttempt !== null &&
  now - lastAttempt > Math.max(120_000, (checkInterval ?? CHECK_INTERVAL_DEFAULT) * 2_000);

/** Each reader owns its cache and validates its complete response before returning it. */
export function createWidgetMonitoring(dependencies: WidgetMonitoringDependencies) {
  const { db, source, monitor, incidents, measurement, degradedSince, caHash, observations } =
    dependencies;
  const store = createWidgetMonitoringStore(db);
  const cache = new Map<string, { at: number; value: unknown }>();
  const monitorView = createMonitorView(db, { incidents, measurement });

  const stateOf = (view: MonitorView, degradedLatencyMs?: number | null) =>
    monitoringState({
      status: view.state.status,
      reason: view.state.reason,
      latencyMs: view.state.latencyMs,
      degradedLatencyMs,
      blocked:
        view.check?.url !== null &&
        view.check?.url !== undefined &&
        !view.check.allowPrivate &&
        isHomePrivateHost(view.check.url),
      measurementReason: measurement.current()?.reason,
    });
  const pictured = (now: number) =>
    monitorView.list({
      audience: 'widget',
      now,
      states: monitor.snapshot(),
      roster: [...source.list(), ...(dependencies.heartbeatRoster?.() ?? [])],
    }).monitors;

  const latency = ({ target, range }: MonitoringQuery, now: number) => {
    if (!observations) return null;
    const serviceId = store.serviceIdOf(target!);
    const match =
      serviceId === undefined ? undefined : source.list().find((i) => i.id === serviceId);
    if (!match) return latencySchema.parse({ generatedAt: now, range, target: null });
    const view = pictured(now).find((row) => row.id === match.id);
    const lastAttempt = attemptOf(
      view?.state.lastAttempt ?? monitor.snapshot()[match.id]?.lastAttempt,
    );
    const stale =
      lastAttempt !== null &&
      (now < lastAttempt ||
        now - lastAttempt > (match.checkInterval ?? CHECK_INTERVAL_DEFAULT) * 2_000);
    const series = observations.latency(match.id, range, now);
    return latencySchema.parse({
      generatedAt: now,
      range,
      target: {
        id: match.id,
        name: match.name,
        state: view
          ? stateOf(view, store.degradedThreshold(match.id))
          : monitoringState({
              status: monitor.snapshot()[match.id]?.status,
              reason: monitor.snapshot()[match.id]?.reason,
              latencyMs: monitor.snapshot()[match.id]?.latencyMs,
              degradedLatencyMs: store.degradedThreshold(match.id),
              blocked: match.url !== null && !match.allowPrivate && isHomePrivateHost(match.url),
              measurementReason: measurement.current()?.reason,
            }),
        stale,
        lastAttempt,
        lastValid: observations.lastValidLatency(match.id, now),
        points: series.points.map(({ start, p50 }) => ({ start, p50 })),
      },
    });
  };

  const certificates = ({ groupNames, pageNames, limit }: MonitoringQuery, now: number) => {
    const allGroups = store.groupNames();
    const allPages = store.pageNames();
    const missingFilter =
      groupNames.some((name) => !allGroups.includes(name)) ||
      pageNames.some((name) => !allPages.includes(name));
    const selected = new Set(
      store
        .namedPlacements()
        .filter(
          (card) =>
            (groupNames.length === 0 ||
              (card.groupName !== null && groupNames.includes(card.groupName))) &&
            (pageNames.length === 0 ||
              (card.pageName !== null && pageNames.includes(card.pageName))),
        )
        .map((card) => card.id),
    );
    const states = monitor.snapshot();
    const savedSignature = store.observationSignatures();
    const items = missingFilter
      ? []
      : source
          .list()
          .filter((item) => item.checkType === 'tls' && selected.has(item.id))
          .map((item) => {
            const current = savedSignature(item.id) === serviceSignature(item, caHash?.());
            const status = current ? states[item.id] : undefined;
            return Object.assign(
              { id: item.id, name: item.name },
              certificateReading(db, item, now, caHash?.()),
              {
                state: monitoringState({
                  status: status?.status,
                  reason: status?.reason,
                  latencyMs: status?.latencyMs,
                  blocked: item.url !== null && !item.allowPrivate && isHomePrivateHost(item.url),
                  measurementReason: measurement.current()?.reason,
                }),
              },
            );
          })
          .sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity) || a.id - b.id);
    return certificatesSchema.parse({
      generatedAt: now,
      items: items.slice(0, limit),
      total: items.length,
      missingFilter,
    });
  };

  const passiveAvailability = (
    target: string | undefined,
    range: MonitoringQuery['range'],
    now: number,
  ) => {
    const passive = pictured(now).find(
      (row) => row.name === target && row.check?.checkType === 'heartbeat',
    );
    return availabilitySchema.parse({
      generatedAt: now,
      range,
      target: passive
        ? {
            id: passive.id,
            name: passive.name,
            isService: false,
            isHeartbeat: true,
            state: stateOf(passive),
            lastAttempt: attemptOf(passive.state.lastAttempt),
            stale: false,
            uptimePct: null,
            checks: 0,
            upChecks: 0,
            downChecks: 0,
            unknownChecks: 0,
            minChecks: UPTIME_MIN_CHECKS,
            reconfigured: false,
            buckets: [],
          }
        : null,
    });
  };

  const availability = ({ target, range }: MonitoringQuery, now: number) => {
    const match = source.list().find((item) => item.name === target);
    if (!match) return passiveAvailability(target, range, now);
    const view = pictured(now).find((row) => row.id === match.id);
    const state = view
      ? stateOf(view, store.degradedThreshold(match.id))
      : monitoringState({
          blocked: match.url !== null && !match.allowPrivate && isHomePrivateHost(match.url),
          measurementReason: measurement.current()?.reason,
        });
    const lastAttempt = attemptOf(
      view?.state.lastAttempt ?? monitor.snapshot()[match.id]?.lastAttempt,
    );
    const summary = uptimeSummarizerOf(db, range, now, false, {}, caHash?.())(match);
    const upChecks = Math.max(0, summary.checks - summary.downChecks - summary.unknownChecks);
    return availabilitySchema.parse({
      generatedAt: now,
      range,
      target: {
        id: match.id,
        name: match.name,
        isService: store.isService(match.id),
        state,
        lastAttempt,
        stale: isStale(match.checkInterval ?? null, lastAttempt, now),
        uptimePct: summary.uptimePct,
        checks: summary.checks,
        upChecks,
        downChecks: summary.downChecks,
        unknownChecks: summary.unknownChecks,
        minChecks: UPTIME_MIN_CHECKS,
        reconfigured: summary.reconfigured,
        buckets: summary.buckets.map((bucket) => ({
          start: bucket.start,
          status: bucket.status,
          checks: bucket.checks ?? 0,
        })),
      },
    });
  };

  const maintenance = (query: MonitoringQuery, now: number) => {
    const { total, rows } = store.maintenance(
      { groups: query.groupNames, pages: query.pageNames },
      now,
      now + query.days * 86_400_000,
      query.limit,
    );
    const heartbeatIds = new Set(dependencies.heartbeatRoster?.().map((item) => item.id));
    return maintenanceSchema.parse({
      generatedAt: now,
      total,
      items: rows.map((row) =>
        Object.assign({}, row, {
          hasService: Boolean(row.hasService),
          ...(heartbeatIds.has(row.monitorId) ? { isHeartbeat: true } : {}),
        }),
      ),
    });
  };

  const recentIncidents = (query: MonitoringQuery, now: number) => {
    const { days, limit, minimumMinutes } = query;
    const rows = store.incidents(
      { groups: query.groupNames, pages: query.pageNames },
      now - days * 86_400_000,
      now,
      minimumMinutes * 60_000,
      limit + 1,
    );
    const heartbeatIds = new Set(dependencies.heartbeatRoster?.().map((item) => item.id));
    return incidentsSchema.parse({
      generatedAt: now,
      periodDays: days,
      items: rows.slice(0, limit).map((row) => {
        const reason = monitoringIncidentReasons.includes(
          row.reason as (typeof monitoringIncidentReasons)[number],
        )
          ? row.reason
          : 'other';
        const httpStatus =
          row.httpStatus !== null &&
          Number.isInteger(row.httpStatus) &&
          row.httpStatus >= 100 &&
          row.httpStatus <= 599
            ? row.httpStatus
            : null;
        const item: Omit<typeof row, 'reason' | 'httpStatus' | 'hasService'> & {
          reason: typeof reason;
          httpStatus: typeof httpStatus;
          hasService: boolean;
        } = Object.assign({}, row, { reason, httpStatus, hasService: Boolean(row.hasService) });
        return Object.assign(item, heartbeatIds.has(row.monitorId) ? { isHeartbeat: true } : {});
      }),
      truncated: rows.length > limit,
    });
  };

  /** The `summary` counts and the `problems` list share one pass over the monitors. */
  const overview = (kind: 'summary' | 'problems', query: MonitoringQuery, now: number) => {
    const { groups, pages, limit, includeDegraded } = query;
    let targets = pictured(now);
    if (groups || pages) {
      const groupIds = new Set(groups?.split(',').map(Number));
      const pageIds = new Set(pages?.split(',').map(Number));
      const selected = new Set(
        store
          .placements()
          .filter(
            (row) =>
              (!groups || (row.groupId !== null && groupIds.has(row.groupId))) &&
              (!pages || (row.pageId !== null && pageIds.has(row.pageId))),
          )
          .map((row) => row.id),
      );
      targets = targets.filter((target) => selected.has(target.id));
    }
    const thresholds = store.degradedThresholds();
    const measuring = measurement.current();
    const counts: MonitoringCounts = {
      down: 0,
      degraded: 0,
      ok: 0,
      maintenance: 0,
      blocked: 0,
      unknown: 0,
    };
    let stale = 0;
    let unmeasured = 0;
    const cards = kind === 'problems' ? store.serviceIds() : new Set<number>();
    const problems = [];
    for (const target of targets) {
      const state = stateOf(target, thresholds.get(target.id));
      counts[state]++;
      const lastAttempt = attemptOf(target.state.lastAttempt);
      const outdated =
        target.check?.checkType === 'heartbeat'
          ? false
          : isStale(target.check?.checkInterval ?? null, lastAttempt, now);
      if (outdated) stale++;
      if (kind !== 'problems') continue;
      if (state === 'unknown' || state === 'blocked') unmeasured++;
      if (state === 'down' || (state === 'degraded' && includeDegraded)) {
        const incident = target.openIncident;
        const reason = incident?.reason ?? target.state.reason;
        const code = incident?.httpStatus ?? target.state.httpStatus;
        problems.push({
          id: target.id,
          name: target.name,
          state,
          lastAttempt,
          stale: outdated,
          latencyMs: target.state.latencyMs,
          since:
            state === 'degraded'
              ? (degradedSince?.since(target.id, thresholds.get(target.id), lastAttempt) ?? null)
              : (incident?.startedAt ?? null),
          reason: reason && safeReasons.has(reason) ? reason : null,
          httpStatus:
            typeof code === 'number' && Number.isInteger(code) && code >= 100 && code <= 599
              ? code
              : null,
          isService: cards.has(target.id),
          ...(target.check?.checkType === 'heartbeat' ? { isHeartbeat: true } : {}),
        });
      }
    }
    if (kind === 'summary')
      return summarySchema.parse({
        generatedAt: now,
        counts,
        stale,
        measurementFailure: measuring !== null,
      });
    return problemsSchema.parse({
      generatedAt: now,
      items: orderMonitoringProblems(problems).slice(0, limit),
      truncated: problems.length > limit,
      total: problems.length,
      unmeasured,
    });
  };

  /** The marked references with their own evidence; addresses decide the kind and stay here. */
  const connectivity = (now: number) => {
    const views = new Map(pictured(now).map((row) => [row.id, row]));
    const marked = source
      .list()
      .filter((service) => isConnectivityReference(service))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
    const summarize = uptimeSummarizerOf(db, '24h', now, false, {}, caHash?.());
    const items = marked.slice(0, MAX_REFERENCES).flatMap((match) => {
      const view = views.get(match.id);
      if (!view) return [];
      let address: string;
      try {
        address = resolveCheckTarget(match);
      } catch {
        // Without an address there is nothing the engine could dial, so it is not a reference.
        return [];
      }
      const lastAttempt = attemptOf(view.state.lastAttempt);
      const uptime = summarize(match);
      return [
        {
          id: match.id,
          name: match.name,
          kind: referenceKind(address),
          state: stateOf(view, store.degradedThreshold(match.id)),
          stale: isStale(match.checkInterval ?? null, lastAttempt, now),
          lastAttempt,
          latencyMs: view.state.latencyMs,
          uptimePct: uptime.uptimePct,
          measuredChecks: Math.max(0, uptime.checks - uptime.unknownChecks),
          unknownChecks: uptime.unknownChecks,
        },
      ];
    });
    return connectivitySchema.parse({ generatedAt: now, items, total: marked.length });
  };

  const readers: Record<MonitoringSourceKind, (query: MonitoringQuery, now: number) => unknown> = {
    serviceTargets: () => serviceTargetsSchema.parse(store.serviceTargets()),
    latency,
    certificates,
    connectivity: (_query, now) => connectivity(now),
    availability,
    maintenance,
    incidents: recentIncidents,
    summary: (query, now) => overview('summary', query, now),
    problems: (query, now) => overview('problems', query, now),
  };

  return {
    /** The source's answer, or null when this installation cannot produce it. */
    read(kind: MonitoringSourceKind, query: MonitoringQuery): unknown {
      const now = Date.now();
      const key = JSON.stringify([
        kind,
        query.limit,
        query.days,
        query.groups,
        query.pages,
        query.minimumMinutes,
        query.includeDegraded,
        query.target,
        query.range,
        ...(kind === 'certificates' ? [store.configVersion(), caHash?.() ?? null] : []),
      ]);
      const cached = cache.get(key);
      if (
        cached &&
        !['latency', 'serviceTargets', 'maintenance'].includes(kind) &&
        now - cached.at < 10_000
      )
        return cached.value;
      const value = readers[kind](query, now);
      if (value === null) return null;
      // Bound cache cardinality even when clients use many parameter combinations.
      if (kind !== 'maintenance') {
        if (cache.size >= 32) cache.clear();
        cache.set(key, { at: now, value });
      }
      return value;
    },
  };
}
