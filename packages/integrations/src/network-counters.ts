/**
 * Byte counters of a source's interfaces, and how two samples of them compare. Counters are totals
 * since they started, never a rate: a difference exists only between two samples in which the same
 * interface is identified and nothing restarted in between.
 */
export type NetworkInterfaceCounters = {
  /** The source's logical interface, for example `wan`. */
  name: string;
  /** The network device counted. Several logical interfaces may share one: never add those. */
  device: string;
  /** How long the logical interface has been up; null when the source does not say. */
  upSeconds: number | null;
  rxBytes: number;
  txBytes: number;
};

export type NetworkCountersReading = {
  /** How long the source has been running; null when it does not say. */
  uptimeSeconds: number | null;
  interfaces: NetworkInterfaceCounters[];
};

export type NetworkCountersSample = NetworkCountersReading & { observedAt: number };

export type NetworkCounterDelta = { name: string; device: string } & (
  | { status: 'ok'; rxBytes: number; txBytes: number; windowMs: number }
  /** `restarted`: the source rebooted. `reset`: the interface or its counter started again. */
  | { status: 'new' | 'device-changed' | 'restarted' | 'reset' | 'unverifiable' | 'gap' }
);

/** Uptime is whole seconds and each sample takes a few requests to read. */
const UPTIME_TOLERANCE_MS = 10_000;

/** True when something that has been up for `seconds` cannot have been up at the earlier sample. */
const startedSince = (seconds: number, before: number, elapsedMs: number) =>
  seconds < before || (seconds - before) * 1000 < elapsedMs - UPTIME_TOLERANCE_MS;

/**
 * One entry per interface of the current sample. `maxGapMs` is the longest window the caller
 * accepts: a longer one says nothing about when the bytes moved.
 */
export function compareNetworkCounters(
  previous: NetworkCountersSample,
  current: NetworkCountersSample,
  maxGapMs: number,
): NetworkCounterDelta[] {
  const windowMs = current.observedAt - previous.observedAt;
  return current.interfaces.map((next): NetworkCounterDelta => {
    const id = { name: next.name, device: next.device };
    const held = previous.interfaces.find((item) => item.name === next.name);
    if (!held) return { ...id, status: 'new' };
    if (held.device !== next.device) return { ...id, status: 'device-changed' };
    if (windowMs <= 0 || windowMs > maxGapMs) return { ...id, status: 'gap' };
    if (previous.uptimeSeconds === null || current.uptimeSeconds === null)
      return { ...id, status: 'unverifiable' };
    if (startedSince(current.uptimeSeconds, previous.uptimeSeconds, windowMs))
      return { ...id, status: 'restarted' };
    // An interface that came up again may have a new device under the same name, counting from zero.
    if (
      (next.upSeconds !== null &&
        held.upSeconds !== null &&
        startedSince(next.upSeconds, held.upSeconds, windowMs)) ||
      next.rxBytes < held.rxBytes ||
      next.txBytes < held.txBytes
    )
      return { ...id, status: 'reset' };
    return {
      ...id,
      status: 'ok',
      rxBytes: next.rxBytes - held.rxBytes,
      txBytes: next.txBytes - held.txBytes,
      windowMs,
    };
  });
}
