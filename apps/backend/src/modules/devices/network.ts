import type {
  DeviceNetwork,
  DeviceNetworkKind,
  DeviceNetworkLink,
  DeviceNetworkState,
} from '@homora/device-contract';
import type { MonitoringState } from '@homora/widgets';

/** One connectivity reference as evidence: no name or address reaches this far. */
export type ReferenceSample = {
  kind: DeviceNetworkKind;
  state: MonitoringState;
  stale: boolean;
  checkedAt: number | null;
  /** Start of its open incident. */
  downSince: number | null;
};

const iso = (value: number | null) => (value === null ? null : new Date(value).toISOString());

const isCurrent = (sample: ReferenceSample) => !sample.stale && sample.checkedAt !== null;

/** Only a current answer is evidence; a reference under maintenance is not expected to give one. */
function stateOf(samples: readonly ReferenceSample[]): DeviceNetworkState {
  const expected = samples.filter((sample) => sample.state !== 'maintenance');
  if (expected.length === 0) return 'maintenance';
  const current = expected.filter((sample) => isCurrent(sample));
  const down = current.filter((sample) => sample.state === 'down').length;
  if (down === expected.length) return 'down';
  if (down > 0 || current.some((sample) => sample.state === 'degraded')) return 'attention';
  // A reference without a current answer keeps the others from speaking for the whole kind.
  const allAnswered =
    current.length === expected.length && current.every((sample) => sample.state === 'ok');
  return allAnswered ? 'ok' : 'unknown';
}

/** The moment the last of them stopped answering, when every incident says when it started. */
function allDownSince(samples: readonly ReferenceSample[]): number | null {
  const starts = samples
    .filter((sample) => sample.state === 'down')
    .map((sample) => sample.downSince);
  return starts.every((start) => start !== null) ? Math.max(...(starts as number[])) : null;
}

function link(kind: DeviceNetworkKind, samples: readonly ReferenceSample[]): DeviceNetworkLink {
  const state = stateOf(samples);
  const checks = samples.flatMap((sample) => (sample.checkedAt === null ? [] : [sample.checkedAt]));
  return {
    kind,
    state,
    total: samples.length,
    answering: samples.filter(
      (sample) => isCurrent(sample) && (sample.state === 'ok' || sample.state === 'degraded'),
    ).length,
    checkedAt: iso(checks.length > 0 ? Math.max(...checks) : null),
    downSince: state === 'down' ? iso(allDownSince(samples)) : null,
    stale: samples.some((sample) => sample.state !== 'maintenance' && sample.stale),
  };
}

export function deviceNetwork(samples: readonly ReferenceSample[]): DeviceNetwork {
  return {
    links: (['external', 'local'] as const).flatMap((kind) => {
      const ofKind = samples.filter((sample) => sample.kind === kind);
      return ofKind.length > 0 ? [link(kind, ofKind)] : [];
    }),
  };
}
