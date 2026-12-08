/** Capacity severity and data freshness are independent: missing data is never a recovery. */
export type CapacitySeverity = 'normal' | 'attention' | 'critical';
export type CapacityPolicy = {
  attention: number;
  critical: number;
  attentionRecovery: number;
  criticalRecovery: number;
  enterMs: number;
  recoverMs: number;
  intervalMs: number;
};
export type CapacityState = {
  severity: CapacitySeverity;
  lastAt: number | null;
  pending: { severity: CapacitySeverity; since: number } | null;
};
export type CapacityReading = { at: number; value: number } | { at: number; value: null };

export function validCapacityPolicy(policy: CapacityPolicy): boolean {
  return (
    Object.values(policy).every((value) => Number.isFinite(value)) &&
    policy.attention >= 0 &&
    policy.critical > policy.attention &&
    policy.attentionRecovery >= 0 &&
    policy.attentionRecovery < policy.attention &&
    policy.criticalRecovery >= policy.attention &&
    policy.criticalRecovery < policy.critical &&
    policy.enterMs >= 0 &&
    policy.recoverMs >= 0 &&
    policy.intervalMs > 0
  );
}

/** Out-of-order and invalid samples are ignored; gaps reset the continuous evidence timer. */
export function evaluateCapacity(
  policy: CapacityPolicy,
  state: CapacityState,
  reading: CapacityReading,
): CapacityState {
  if (!validCapacityPolicy(policy)) throw new Error('Invalid capacity policy');
  if (!Number.isFinite(reading.at) || (state.lastAt !== null && reading.at <= state.lastAt))
    return state;
  if (reading.value === null || !Number.isFinite(reading.value) || reading.value < 0)
    return { ...state, lastAt: reading.at, pending: null };

  const gap = state.lastAt === null || reading.at - state.lastAt > policy.intervalMs * 2;
  const value = reading.value;
  let target: CapacitySeverity;
  if (value >= policy.critical) target = 'critical';
  else if (state.severity === 'critical' && value > policy.criticalRecovery) target = 'critical';
  else if (value >= policy.attention) target = 'attention';
  else if (state.severity !== 'normal' && value > policy.attentionRecovery) target = 'attention';
  else target = 'normal';

  if (target === state.severity)
    return { severity: state.severity, lastAt: reading.at, pending: null };
  const rank = { normal: 0, attention: 1, critical: 2 } as const;
  const duration = rank[target] > rank[state.severity] ? policy.enterMs : policy.recoverMs;
  const since = !gap && state.pending?.severity === target ? state.pending.since : reading.at;
  return reading.at - since >= duration
    ? { severity: target, lastAt: reading.at, pending: null }
    : { severity: state.severity, lastAt: reading.at, pending: { severity: target, since } };
}

/** Freshness describes collection independently from the last confirmed severity. */
export function capacityFreshness(
  lastValidAt: number | null,
  now: number,
  intervalMs: number,
): 'unavailable' | 'stale' | 'fresh' {
  if (!Number.isFinite(now) || !Number.isFinite(intervalMs) || intervalMs <= 0)
    throw new Error('Invalid freshness parameters');
  if (lastValidAt === null || !Number.isFinite(lastValidAt) || lastValidAt > now)
    return 'unavailable';
  const age = now - lastValidAt;
  if (age >= intervalMs * 4) return 'unavailable';
  return age >= intervalMs * 2 ? 'stale' : 'fresh';
}
