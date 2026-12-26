import type { DatabaseSync } from 'node:sqlite';
import type { DeviceNetwork, DeviceNetworkKind } from '@homora/device-contract';
import { monitoringState } from '@homora/widgets';
import {
  createMonitoringSource,
  isCheckStale,
  isConnectivityReference,
  referenceKind,
  resolveCheckTarget,
  type createIncidentStore,
  type createMeasurementGuard,
  type createServiceMonitor,
} from '../monitoring/index.js';
import { deviceNetwork, type ReferenceSample } from './network.js';

type NetworkSources = {
  sqlite: DatabaseSync;
  serviceMonitor: Pick<ReturnType<typeof createServiceMonitor>, 'snapshot'>;
  incidents: Pick<ReturnType<typeof createIncidentStore>, 'open' | 'settings'>;
  measurement: Pick<ReturnType<typeof createMeasurementGuard>, 'current'>;
};

/** The monitors marked as connectivity references, and which side of the router each one tests. */
export function connectivityReferences(sqlite: DatabaseSync) {
  return createMonitoringSource(sqlite)
    .list()
    .filter((monitor) => isConnectivityReference(monitor))
    .flatMap((monitor) => {
      let address: string;
      try {
        address = resolveCheckTarget(monitor);
      } catch {
        // Without an address there is nothing the engine could dial, so it is not a reference.
        return [];
      }
      const kind: DeviceNetworkKind = referenceKind(address) === 'public' ? 'external' : 'local';
      return [{ monitor, kind }];
    });
}

/** What each marked connectivity reference last answered, judged as the web widget judges it. */
function referenceSamples(deps: NetworkSources, now: number): ReferenceSample[] {
  const states = deps.serviceMonitor.snapshot();
  const open = deps.incidents.open();
  const settings = deps.incidents.settings();
  const measurementReason = deps.measurement.current()?.reason;
  return connectivityReferences(deps.sqlite).map(({ monitor, kind }) => {
    const state = states[monitor.id];
    const checked = state?.lastAttempt ? Date.parse(state.lastAttempt) : NaN;
    const checkedAt = Number.isFinite(checked) ? checked : null;
    return {
      kind,
      state: monitoringState({
        status: state?.status,
        reason: state?.reason,
        latencyMs: state?.latencyMs,
        degradedLatencyMs: settings.get(monitor.id)?.degradedLatencyMs,
        blocked: false,
        measurementReason,
      }),
      stale: isCheckStale(monitor.checkInterval, checkedAt, now),
      checkedAt,
      downSince: open[monitor.id]?.startedAt ?? null,
    };
  });
}

export const readDeviceNetwork = (deps: NetworkSources, now: number): DeviceNetwork =>
  deviceNetwork(referenceSamples(deps, now));
