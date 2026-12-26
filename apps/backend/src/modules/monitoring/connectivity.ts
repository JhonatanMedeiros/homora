import { CHECK_INTERVAL_DEFAULT } from '@homora/shared';
import { isPrivateHost } from '@homora/utils';

export type ReferenceKind = 'public' | 'private';

/**
 * A reference is a probe the operator marked that Homora dials itself (ADR 0059). A card, a
 * heartbeat and an agent-fed probe never qualify, even if the column was set by hand.
 */
export function isConnectivityReference(service: {
  connectivityReference?: boolean;
  agentSourceId?: string | null;
  url?: string | null;
}): boolean {
  return (
    service.connectivityReference === true &&
    !service.agentSourceId &&
    (service.url === null || service.url === undefined)
  );
}

/** Private means the address itself is local. Homora does not resolve DNS to decide the kind. */
export function referenceKind(address: string): ReferenceKind {
  return isPrivateHost(address) ? 'private' : 'public';
}

export type ReferenceReading = { kind: ReferenceKind; failing: boolean };

/**
 * A check shown as old: twice its interval without a new one, and never under two minutes. A check
 * that never ran is not old, it is missing.
 */
export function isCheckStale(
  intervalSeconds: number | null | undefined,
  lastAttemptMs: number | null,
  nowMs: number,
): boolean {
  if (lastAttemptMs === null) return false;
  return (
    nowMs - lastAttemptMs > Math.max(120_000, (intervalSeconds ?? CHECK_INTERVAL_DEFAULT) * 2_000)
  );
}

/**
 * Kinds are independent. A public target is held when every reference of one applicable kind is
 * unavailable. A private target is held only by private references. A kind with no reference, or
 * with one that is not unavailable, does not hold.
 */
export function shouldHoldFailure(
  targetIsPublic: boolean,
  readings: readonly ReferenceReading[],
): boolean {
  const groups = new Map<ReferenceKind, boolean[]>();
  for (const reading of readings) {
    if (reading.kind === 'public' && !targetIsPublic) continue;
    const flags = groups.get(reading.kind) ?? [];
    flags.push(reading.failing);
    groups.set(reading.kind, flags);
  }
  for (const flags of groups.values()) if (flags.length > 0 && flags.every(Boolean)) return true;
  return false;
}

/**
 * A result is fresh when it is no older than the reference's own interval and no older than the
 * check it would explain. Equal timestamps count as fresh, so a frozen clock does not re-check.
 */
export function referenceResultFresh(
  lastAttempt: string | null | undefined,
  intervalSeconds: number | null | undefined,
  failingAtMs: number,
  nowMs: number,
): boolean {
  if (!lastAttempt) return false;
  const at = Date.parse(lastAttempt);
  if (Number.isNaN(at)) return false;
  const intervalMs = (intervalSeconds ?? CHECK_INTERVAL_DEFAULT) * 1000;
  if (nowMs - at > intervalMs) return false;
  return at >= failingAtMs;
}
