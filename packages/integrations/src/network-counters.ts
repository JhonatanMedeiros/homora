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

/**
 * The difference between two samples of one device. Logical interfaces that share a device read the
 * same counters, so there is one entry per device and never one to add to another.
 */
export type NetworkCounterDelta = { device: string; names: string[] } & (
  | { status: 'ok'; rxBytes: number; txBytes: number; windowMs: number }
  /**
   * `restarted`: the source rebooted. `uptime-mismatch`: it has been up longer than the window
   * explains, so it may be another machine. `reset`: an interface or its counter started again.
   */
  | {
      status:
        | 'new'
        | 'device-changed'
        | 'restarted'
        | 'uptime-mismatch'
        | 'reset'
        | 'unverifiable'
        | 'gap';
    }
);

/** Uptime is whole seconds and each sample takes a few requests to read. */
const UPTIME_TOLERANCE_MS = 10_000;

/** True when something that has been up for `seconds` cannot have been up at the earlier sample. */
export const startedSince = (seconds: number, before: number, elapsedMs: number) =>
  seconds < before || (seconds - before) * 1000 < elapsedMs - UPTIME_TOLERANCE_MS;

/**
 * True when the uptime advanced as much as the window: the same thing ran all along. One that
 * advanced further is something else under the same identifiers, up since before.
 */
export const ranThrough = (seconds: number, before: number, elapsedMs: number) =>
  !startedSince(seconds, before, elapsedMs) &&
  (seconds - before) * 1000 <= elapsedMs + UPTIME_TOLERANCE_MS;

/** Whether this logical interface shows that its device's counters may have started again. */
function cameUpAgain(
  next: NetworkInterfaceCounters,
  held: NetworkInterfaceCounters | undefined,
  elapsedMs: number,
) {
  if (next.upSeconds === null) return false;
  // Up for less than the window, it came up during it, whatever was known before.
  if (next.upSeconds * 1000 < elapsedMs - UPTIME_TOLERANCE_MS) return true;
  const before = held?.upSeconds ?? null;
  return before !== null && startedSince(next.upSeconds, before, elapsedMs);
}

function byDevice(interfaces: readonly NetworkInterfaceCounters[]) {
  const devices = new Map<string, NetworkInterfaceCounters[]>();
  for (const item of interfaces) {
    const held = devices.get(item.device);
    if (held) held.push(item);
    else devices.set(item.device, [item]);
  }
  return devices;
}

/** What one device moved in the window, or why that cannot be known. */
function deltaOf(
  device: string,
  members: readonly NetworkInterfaceCounters[],
  held: readonly NetworkInterfaceCounters[] | undefined,
  known: ReadonlySet<string>,
  uptime: { before: number | null; now: number | null },
  windowMs: number,
  maxGapMs: number,
): NetworkCounterDelta {
  const names = Array.from(members, (item) => item.name).sort();
  const nothing = (status: Exclude<NetworkCounterDelta['status'], 'ok'>): NetworkCounterDelta => ({
    device,
    names,
    status,
  });
  if (!held) return nothing(names.some((name) => known.has(name)) ? 'device-changed' : 'new');
  if (windowMs <= 0 || windowMs > maxGapMs) return nothing('gap');
  if (uptime.before === null || uptime.now === null) return nothing('unverifiable');
  if (!ranThrough(uptime.now, uptime.before, windowMs))
    return nothing(
      startedSince(uptime.now, uptime.before, windowMs) ? 'restarted' : 'uptime-mismatch',
    );
  // An interface that came up again may have a new device under the same name, counting from zero.
  const reset = members.some((next) =>
    cameUpAgain(
      next,
      held.find((item) => item.name === next.name),
      windowMs,
    ),
  );
  // Read at once from one device, the members agree; the highest is the strictest comparison.
  const rxBefore = Math.max(...held.map((item) => item.rxBytes));
  const txBefore = Math.max(...held.map((item) => item.txBytes));
  const rxNow = Math.min(...members.map((item) => item.rxBytes));
  const txNow = Math.min(...members.map((item) => item.txBytes));
  if (reset || rxNow < rxBefore || txNow < txBefore) return nothing('reset');
  return {
    device,
    names,
    status: 'ok',
    rxBytes: rxNow - rxBefore,
    txBytes: txNow - txBefore,
    windowMs,
  };
}

/**
 * One entry per device of the current sample. `maxGapMs` is the longest window the caller accepts:
 * a longer one says nothing about when the bytes moved. A reset seen on any interface of a device
 * discards the whole device.
 */
export function compareNetworkCounters(
  previous: NetworkCountersSample,
  current: NetworkCountersSample,
  maxGapMs: number,
): NetworkCounterDelta[] {
  const windowMs = current.observedAt - previous.observedAt;
  const before = byDevice(previous.interfaces);
  const known = new Set(previous.interfaces.map((item) => item.name));
  const uptime = { before: previous.uptimeSeconds, now: current.uptimeSeconds };
  return Array.from(byDevice(current.interfaces), ([device, members]) =>
    deltaOf(device, members, before.get(device), known, uptime, windowMs, maxGapMs),
  );
}
