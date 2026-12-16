/** Enough of a live status to see a shared failure. Unknown is not measured. */
export type FailureReading = { status?: string; reason?: string | null };

/**
 * The same majority the monitor logs: at least three measured checks, and one unavailable
 * reason on more than half of them. A marked reference already holds those failures, so the
 * hint stays quiet. An unloaded probe list is not evidence that none is marked.
 */
export function systemicFailureWithoutReference(
  statuses: Record<number, FailureReading | undefined>,
  probes: readonly { connectivityReference?: boolean }[] | null,
): boolean {
  if (probes === null || probes.some((probe) => probe.connectivityReference === true)) return false;
  const byReason: Record<string, number> = {};
  let measured = 0;
  for (const state of Object.values(statuses)) {
    if (!state || state.status === 'unknown' || state.status === undefined) continue;
    measured++;
    if (state.status !== 'unavailable') continue;
    const reason = state.reason || 'unavailable';
    byReason[reason] = (byReason[reason] ?? 0) + 1;
  }
  const top = Math.max(0, ...Object.values(byReason));
  return measured >= 3 && top * 2 > measured;
}
