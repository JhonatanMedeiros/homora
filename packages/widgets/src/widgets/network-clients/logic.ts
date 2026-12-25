export type ClientCounts =
  | { status: 'counted'; total: number; wired: number; wireless: number }
  | { status: 'disabled' | 'unconfirmed' | 'unreported' | 'failed' };

const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** Reads only the aggregate counts. A missing count is a reason, never zero. */
export function readClientCounts(data: unknown): ClientCounts | null {
  const summary = record(data);
  if (!summary) return null;
  if (summary.clients === null) {
    const reason = record(summary.unavailable)?.clients;
    if (reason === 'collection-disabled') return { status: 'disabled' };
    if (reason === 'collection-unknown') return { status: 'unconfirmed' };
    if (reason === 'not-reported') return { status: 'unreported' };
    return { status: 'failed' };
  }
  const clients = record(summary.clients);
  const total = count(clients?.total);
  const wired = count(clients?.wired);
  const wireless = count(clients?.wireless);
  if (total === null || wired === null || wireless === null) return null;
  return { status: 'counted', total, wired, wireless };
}
