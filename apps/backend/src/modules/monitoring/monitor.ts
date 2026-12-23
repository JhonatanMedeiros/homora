import { isPrivateHost } from '@homora/utils';
import type { MonitoringService } from './service-source.js';
import {
  AGENT_CHECK_REASONS,
  CHECK_INTERVAL_DEFAULT,
  type AgentCheckReason,
  type CheckType,
} from '@homora/shared';
import {
  isConnectivityReference,
  referenceKind,
  referenceResultFresh,
  shouldHoldFailure,
  type ReferenceReading,
} from './connectivity.js';
import { resolveCheckTarget } from './target.js';
import { serviceSignature } from './signature.js';
import { noopLog, type Log } from '../../core/logger.js';
import {
  classify,
  checkService,
  PingUnavailableError,
  type CheckResult,
  type ServiceStatus,
} from '@homora/checks';

export { classify, checkService, PingUnavailableError, CERT_WARNING_DAYS } from '@homora/checks';
export type { CheckResult, ServiceStatus, StatusReason } from '@homora/checks';

const unchecked = (): ServiceStatus => ({
  status: 'unknown',
  lastAttempt: null,
  reason: 'unchecked',
  httpStatus: null,
  latencyMs: null,
});

/**
 * What a remote agent reported for one of its monitors (ADR 0045). `silent` and `none` both leave
 * the monitor unknown; the difference matters to the agent's measurement guard, not here.
 */
export type AgentReading =
  | { kind: 'silent' }
  | { kind: 'none' }
  | {
      kind: 'result';
      reason: AgentCheckReason;
      latencyMs: number | null;
      httpStatus: number | null;
      certExpiresAt?: number;
      /** Server time the result arrived; it is the observation's time. */
      receivedAt: number;
    };

/** Polling frequency to find due services; each service configures its own interval. */
const tickMs = 10_000;
/** Tolerance buffer so services checked nearly an interval ago do not wait for another tick. */
const dueSlackMs = 2_000;
/** Maximum duration to initiate checks within a cycle; remaining services carry over to next cycle. */
const cycleBudgetMs = 45_000;
const maxConcurrentChecks = 5;
/** Fewer measured services than this cannot tell a systemic failure from one broken service. */
const systemicMinServices = 3;

/** The raw reason a check threw, kept out of the public `reason` and out of the API. */
type RawFailure = { code: string | null; message: string };

const rawFailure = (error: unknown): RawFailure => ({
  code:
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : null,
  message: error instanceof Error ? error.message : String(error),
});

/**
 * Whether the refusal is about how the monitor is set up: a separate check address, a private
 * network without consent, or an address on the local machine or network that is never allowed.
 */
function isRefusedByPolicy(service: MonitoringService, error: unknown): boolean {
  if (service.checkUrl) return true;
  if ((error as { privateNetwork?: unknown }).privateNetwork === true) return true;
  return isPrivateHost(resolveCheckTarget(service));
}

export function createServiceMonitor(
  getServices: () => Promise<MonitoringService[]>,
  check: (
    url: string,
    allowPrivate?: boolean,
    type?: CheckType,
    match?: string | null,
    now?: () => number,
    options?: { insecureTls?: boolean; ca?: string },
  ) => Promise<CheckResult> = checkService,
  now: () => number = Date.now,
  publish?: (services: MonitoringService[], states: Record<number, ServiceStatus>) => void,
  /** Services in a scheduled maintenance window at the given time; they are not probed. */
  inMaintenance: (at: number) => ReadonlySet<number> = () => new Set(),
  trust: () => { bundle: string; hash: string } | null = () => null,
  log: Log = noopLog,
  /** Newest reports of the monitors remote agents feed; read once per cycle. */
  agentReadings: () => ReadonlyMap<number, AgentReading> = () => new Map(),
) {
  const states = new Map<number, ServiceStatus>();
  /** Raw failure behind each unavailable state that came from a thrown check. */
  const failures = new Map<number, RawFailure>();
  /** Failure shared by most monitors right now, so the warning is logged once, not every cycle. */
  let systemic: string | null = null;
  let lastCycleAt: number | null = null;
  /** Configuration each state was measured under, so edited services are probed again and only those. */
  const signatures = new Map<number, string>();
  let running: Promise<void> | undefined;
  let generation = 0;
  let rerunRequested = false;
  let rerunForce = false;

  /**
   * One debug line per cycle, and a warning when most measured services fail for the same
   * reason: that points at the monitor's own environment (DNS, network policy, trust store),
   * not at the services.
   */
  function summarize(
    current: MonitoringService[],
    checked: number,
    durationMs: number,
    held: number,
  ) {
    const byReason: Record<string, number> = {};
    let measured = 0;
    for (const service of current) {
      const state = states.get(service.id);
      if (!state || state.status === 'unknown') continue;
      measured++;
      if (state.status !== 'unavailable') continue;
      const key = failures.get(service.id)?.code ?? state.reason;
      byReason[key] = (byReason[key] ?? 0) + 1;
    }
    log.debug({ checked, measured, failuresByReason: byReason, durationMs }, 'monitor cycle');
    const [topReason, topCount] = Object.entries(byReason).sort((a, b) => b[1] - a[1])[0] ?? [];
    const widespread =
      topReason !== undefined && measured >= systemicMinServices && topCount * 2 > measured;
    const holding =
      held > 0
        ? `holding ${held} failure${held === 1 ? '' : 's'} because a connectivity reference is down`
        : null;
    if (widespread) {
      if (systemic !== topReason)
        log.warn(
          { reason: topReason, failing: topCount, measured, failuresByReason: byReason },
          `systemic monitoring failure: ${topCount} of ${measured} services fail with ${topReason}${holding ? `; ${holding}` : ''}`,
        );
      systemic = topReason;
    } else if (holding) {
      if (systemic !== 'holding')
        log.warn(
          { reason: 'connectivity-lost', failing: held, measured, failuresByReason: byReason },
          `systemic monitoring failure: ${holding}`,
        );
      systemic = 'holding';
    } else if (systemic !== null) {
      log.info({ previous: systemic, measured }, 'systemic monitoring failure cleared');
      systemic = null;
    }
  }

  async function run(force = false) {
    if (running) {
      if (force) {
        rerunRequested = true;
        rerunForce = true;
      }
      return running;
    }
    const runGeneration = generation;
    running = (async () => {
      let current: MonitoringService[];
      try {
        current = await getServices();
      } catch (error) {
        // A dashboard read remains usable when monitoring cannot read the DB, but the cycle is lost.
        log.error({ err: error }, 'monitor cycle skipped: could not read the services to check');
        return;
      }
      if (runGeneration !== generation) return;
      const ca = trust();
      // Publishing rewrites observation rows, so it only happens when something changed.
      let changed = false;
      const currentIds = new Set(current.map(({ id }) => id));
      for (const id of states.keys())
        if (!currentIds.has(id)) {
          states.delete(id);
          failures.delete(id);
          signatures.delete(id);
          changed = true;
        }
      for (const service of current) {
        const signature = serviceSignature(service, ca?.hash);
        if (states.has(service.id) && signatures.get(service.id) !== signature) {
          // Edited since the last probe: the old result no longer describes this service.
          states.set(service.id, unchecked());
          changed = true;
        }
        if (!states.has(service.id)) {
          states.set(service.id, unchecked());
          changed = true;
        }
        signatures.set(service.id, signature);
      }
      // No fixed quantity limit: oldest (or never probed) run first, and cycle stops
      // initiating checks once time budget is exhausted. Remaining services retain previous
      // state and take precedence in the following cycle.
      const lastOf = (id: number) => states.get(id)?.lastAttempt ?? '';
      const startedAt = now();
      const paused = inMaintenance(startedAt);
      const isDue = (service: MonitoringService) => {
        const last = lastOf(service.id);
        if (!last) return true;
        // Entering or leaving a maintenance window shows at once, not at the next interval.
        if (paused.has(service.id) !== (states.get(service.id)?.reason === 'maintenance'))
          return true;
        const interval = (service.checkInterval ?? CHECK_INTERVAL_DEFAULT) * 1000;
        return startedAt - Date.parse(last) >= interval - dueSlackMs;
      };
      const monitored = current
        .filter((service) => !service.agentSourceId && (force || isDue(service)))
        .sort((a, b) => lastOf(a.id).localeCompare(lastOf(b.id)));
      let nextIndex = 0;
      let checked = 0;
      let held = 0;
      /** One extra check per reference per cycle, shared with that reference's own scheduled check. */
      const referenceLocks = new Map<number, Promise<null>>();
      const referenceRefreshed = new Set<number>();
      const withReferenceLock = (id: number, task: () => Promise<void>) => {
        const previous = referenceLocks.get(id) ?? Promise.resolve(null);
        const locked = previous.then(task, task);
        referenceLocks.set(
          id,
          locked.then(
            () => null,
            () => null,
          ),
        );
        return locked;
      };
      const measure = async (
        service: MonitoringService,
        attemptedAt: string,
      ): Promise<{ status: ServiceStatus; failure?: RawFailure } | null> => {
        try {
          const target = resolveCheckTarget(service);
          const args = [
            target,
            service.allowPrivate === true,
            service.checkType ?? 'http',
            service.checkMatch ?? null,
          ] as const;
          const options = {
            ...(service.checkInsecure ? { insecureTls: true } : {}),
            ...(ca && !service.checkInsecure ? { ca: ca.bundle } : {}),
          };
          const result =
            Object.keys(options).length > 0
              ? await check(...args, undefined, options)
              : await check(...args);
          if (runGeneration !== generation) return null;
          return {
            status: {
              ...(result.outcome ??
                (result.httpStatus === null
                  ? { status: 'available' as const, reason: 'reachable' as const }
                  : classify(result.httpStatus, service.expectedStatus))),
              ...(result.certExpiresAt ? { certExpiresAt: result.certExpiresAt } : {}),
              lastAttempt: attemptedAt,
              httpStatus: result.httpStatus,
              ...(result.httpStatus !== null && service.expectedStatus
                ? { expectedStatus: String(service.expectedStatus) }
                : {}),
              latencyMs: result.latencyMs,
            },
          };
        } catch (error) {
          if (runGeneration !== generation) return null;
          if (error instanceof PingUnavailableError) {
            states.set(service.id, { ...unchecked(), lastAttempt: attemptedAt });
            log.warn(
              { service: service.id, name: service.name },
              'ping check unavailable: ping is missing or not permitted to send ICMP',
            );
            return null;
          }
          const failure = rawFailure(error);
          const blocked =
            failure.code === 'destination-disallowed' && isRefusedByPolicy(service, error);
          return {
            status: {
              status: blocked ? 'unknown' : 'unavailable',
              lastAttempt: attemptedAt,
              reason: blocked ? 'destination-blocked' : 'no-response',
              httpStatus: null,
              latencyMs: null,
            },
            failure,
          };
        }
      };
      /** Reuses a fresh reference result, or runs that reference once for this cycle. */
      const refreshReference = async (
        ref: MonitoringService,
        kind: ReferenceReading['kind'],
        failingAtMs: number,
      ): Promise<ReferenceReading> => {
        if (!paused.has(ref.id)) {
          await withReferenceLock(ref.id, async () => {
            if (runGeneration !== generation) return;
            const state = states.get(ref.id);
            if (
              referenceRefreshed.has(ref.id) ||
              referenceResultFresh(state?.lastAttempt, ref.checkInterval, failingAtMs, now())
            )
              return;
            referenceRefreshed.add(ref.id);
            const attemptedAt = new Date(now()).toISOString();
            checked++;
            changed = true;
            const measured = await measure(ref, attemptedAt);
            if (measured && runGeneration === generation)
              settle(ref, measured.status, measured.failure);
          });
        }
        return { kind, failing: states.get(ref.id)?.status === 'unavailable' };
      };
      const holdFailure = async (service: MonitoringService, failingAtMs: number) => {
        let target: string;
        try {
          target = resolveCheckTarget(service);
        } catch {
          return false;
        }
        const targetIsPublic = !isPrivateHost(target);
        const applicable: Promise<ReferenceReading>[] = [];
        for (const ref of current) {
          if (!isConnectivityReference(ref)) continue;
          let address: string;
          try {
            address = resolveCheckTarget(ref);
          } catch {
            continue;
          }
          const kind = referenceKind(address);
          if (kind === 'public' && !targetIsPublic) continue;
          applicable.push(refreshReference(ref, kind, failingAtMs));
        }
        const readings = await Promise.all(applicable);
        if (runGeneration !== generation) return false;
        return shouldHoldFailure(targetIsPublic, readings);
      };
      const applyMeasurement = async (service: MonitoringService, attemptedAt: string) => {
        const measured = await measure(service, attemptedAt);
        if (!measured || runGeneration !== generation) return;
        let next = measured.status;
        let failure = measured.failure;
        // A reference is never held. Its own failure is the one alert the operator gets.
        if (next.status === 'unavailable' && !isConnectivityReference(service)) {
          const lost = await holdFailure(service, Date.parse(attemptedAt));
          if (runGeneration !== generation) return;
          if (lost) {
            next = {
              status: 'unknown',
              lastAttempt: attemptedAt,
              reason: 'connectivity-lost',
              httpStatus: null,
              latencyMs: null,
            };
            failure = undefined;
            held++;
          }
        }
        settle(service, next, failure);
      };
      /** The scheduled check yields when this cycle already refreshed that reference. */
      const runReference = async (service: MonitoringService, attemptedAt: string) => {
        if (referenceRefreshed.has(service.id) || runGeneration !== generation) return;
        changed = true;
        checked++;
        await applyMeasurement(service, attemptedAt);
      };
      /** Stores a measured result and logs it only when the service changed state. */
      const settle = (service: MonitoringService, next: ServiceStatus, failure?: RawFailure) => {
        const previous = states.get(service.id);
        states.set(service.id, next);
        if (failure) failures.set(service.id, failure);
        else failures.delete(service.id);
        if (
          previous &&
          previous.status === next.status &&
          (next.status !== 'unavailable' || previous.reason === next.reason)
        )
          return;
        const first = !previous || previous.status === 'unknown';
        const fields = {
          service: service.id,
          name: service.name,
          checkType: service.checkType ?? 'http',
          from: previous?.status ?? 'unknown',
          to: next.status,
          reason: next.reason,
          ...(next.httpStatus === null ? {} : { httpStatus: next.httpStatus }),
          ...(failure ? { errorCode: failure.code, errorMessage: failure.message } : {}),
        };
        const message = `service ${fields.from} -> ${fields.to}: ${next.reason}`;
        if (next.status === 'unavailable') log.warn(fields, message);
        else if (first) log.debug(fields, message);
        else log.info(fields, message);
      };
      // Agent monitors are never probed here: they record what their agent reported, once per new
      // report. Anything else (silent agent, revoked source, check gone) leaves them unknown
      // without a new observation, so it changes no incident and no uptime.
      let readings: ReadonlyMap<number, AgentReading> = new Map();
      try {
        readings = agentReadings();
      } catch (error) {
        log.error({ err: error }, 'could not read the remote agent reports');
      }
      for (const service of current) {
        if (!service.agentSourceId) continue;
        const previous = states.get(service.id);
        const reading = readings.get(service.id);
        if (reading?.kind !== 'result') {
          if (previous?.status === 'unknown' && previous.reason === 'unchecked') continue;
          states.set(service.id, { ...unchecked(), lastAttempt: previous?.lastAttempt ?? null });
          changed = true;
          continue;
        }
        const attemptedAt = new Date(reading.receivedAt).toISOString();
        const inWindow = paused.has(service.id);
        // Already settled: no need to look the window up again every cycle.
        if (
          !inWindow &&
          previous?.lastAttempt === attemptedAt &&
          previous.reason !== 'maintenance' &&
          previous.reason !== 'unchecked'
        )
          continue;
        // A report received during a window was never a valid sample of the service, even when
        // it is still fresh after the window ended (or after a restart): wait for a later one.
        // Incidents already open are untouched, since nothing is settled for this report.
        const duringWindow = inWindow || inMaintenance(reading.receivedAt).has(service.id);
        const shown = inWindow ? 'maintenance' : 'unchecked';
        if (duringWindow) {
          if (previous?.lastAttempt === attemptedAt && previous.reason === shown) continue;
          changed = true;
          states.set(service.id, {
            status: 'unknown',
            lastAttempt: attemptedAt,
            reason: shown,
            httpStatus: null,
            latencyMs: null,
          });
          continue;
        }
        // Silence keeps the last report's time: the same report is not a new observation.
        if (previous?.lastAttempt === attemptedAt && previous.reason !== 'maintenance') continue;
        changed = true;
        settle(service, {
          status: AGENT_CHECK_REASONS[reading.reason],
          reason: reading.reason,
          lastAttempt: attemptedAt,
          httpStatus: reading.httpStatus,
          latencyMs: reading.latencyMs,
          ...(reading.certExpiresAt ? { certExpiresAt: reading.certExpiresAt } : {}),
        });
      }
      await Promise.all(
        Array.from({ length: Math.min(maxConcurrentChecks, monitored.length) }, async () => {
          while (
            nextIndex < monitored.length &&
            // A newer cycle replaces `generation` from outside this worker.
            // oxlint-disable-next-line eslint/no-unmodified-loop-condition
            runGeneration === generation &&
            now() - startedAt < cycleBudgetMs
          ) {
            const service = monitored[nextIndex++];
            const attemptedAt = new Date(now()).toISOString();
            if (paused.has(service.id)) {
              changed = true;
              checked++;
              states.set(service.id, {
                status: 'unknown',
                lastAttempt: attemptedAt,
                reason: 'maintenance',
                httpStatus: null,
                latencyMs: null,
              });
              continue;
            }
            if (isConnectivityReference(service))
              // oxlint-disable-next-line eslint/no-await-in-loop -- one of a bounded set of workers; they run in parallel
              await withReferenceLock(service.id, () => runReference(service, attemptedAt));
            else {
              changed = true;
              checked++;
              // oxlint-disable-next-line eslint/no-await-in-loop -- one of a bounded set of workers; they run in parallel
              await applyMeasurement(service, attemptedAt);
            }
          }
        }),
      );
      if (runGeneration === generation && changed) publish?.(current, Object.fromEntries(states));
      lastCycleAt = now();
      if (checked > 0) summarize(current, checked, now() - startedAt, held);
    })();
    try {
      await running;
    } finally {
      const rerun = rerunRequested;
      const rerunForced = rerunForce;
      rerunRequested = false;
      rerunForce = false;
      running = undefined;
      if (rerun) void run(rerunForced);
    }
  }

  return {
    run,
    /**
     * Configuration changed. Results of the cycle in progress are discarded and a new cycle
     * starts at once; it probes only services that are new or whose monitoring configuration
     * changed (see `signatures`), not the whole inventory, so one edit costs one check.
     */
    invalidate() {
      generation++;
      if (running) {
        rerunRequested = true;
        return running;
      }
      return run();
    },
    snapshot() {
      return Object.fromEntries(states);
    },
    /** When the last cycle completed; null before the first one. `/api/health` reports its age. */
    health() {
      return { lastCycleAt };
    },
    /** Raw reason of the last thrown check per service, for diagnostics; never sent to clients. */
    lastFailure(id: number) {
      return failures.get(id);
    },
  };
}

export function startServiceMonitor(monitor: ReturnType<typeof createServiceMonitor>) {
  const initial = setTimeout(() => void monitor.run(true), 0);
  const interval = setInterval(() => void monitor.run(), tickMs);
  initial.unref();
  interval.unref();
  return () => {
    clearTimeout(initial);
    clearInterval(interval);
  };
}
