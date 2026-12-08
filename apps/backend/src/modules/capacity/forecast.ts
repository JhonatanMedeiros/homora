const DAY = 86_400_000;
const HORIZON_DAYS = 180;
export type ForecastPoint = {
  startAt: number;
  count: number;
  expected: number;
  usedSum: number;
  minTotal: number;
  maxTotal: number;
};
export type CapacityForecast =
  | {
      status: 'unavailable';
      reason:
        | 'insufficient'
        | 'stale'
        | 'resized'
        | 'reset'
        | 'no-growth'
        | 'uncertain'
        | 'beyond-horizon';
    }
  | {
      status: 'estimated';
      from: number;
      to: number;
      coverage: number;
      slopePerDay: number;
      lowerAt: number;
      estimateAt: number;
      upperAt: number;
      method: 'theil-sen-block-bootstrap';
    };

function median(values: number[]) {
  // The copied array is local to this calculation.
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}
function slope(points: { x: number; y: number }[]) {
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      slopes.push((points[j]!.y - points[i]!.y) / (points[j]!.x - points[i]!.x));
  return median(slopes);
}
function random(seed = 7_319) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function invalidDays(days: ForecastPoint[], now: number): boolean {
  return days.some(
    (d, i) =>
      !Number.isSafeInteger(d.startAt) ||
      d.startAt < 0 ||
      d.startAt % DAY !== 0 ||
      d.startAt + DAY > now ||
      !Number.isSafeInteger(d.count) ||
      !Number.isSafeInteger(d.expected) ||
      d.count < 1 ||
      d.expected < d.count ||
      !Number.isFinite(d.usedSum) ||
      d.usedSum < 0 ||
      !Number.isFinite(d.minTotal) ||
      d.minTotal <= 0 ||
      !Number.isFinite(d.maxTotal) ||
      d.maxTotal < d.minTotal ||
      (i > 0 && days[i - 1]!.startAt === d.startAt),
  );
}

function bootstrap(points: { x: number; y: number }[], trend: number, remaining: number): number[] {
  const intercept = median(points.map((p) => p.y - trend * p.x));
  const residuals = points.map((p) => p.y - (intercept + trend * p.x));
  const rng = random();
  const estimates: number[] = [];
  for (let iteration = 0; iteration < 200; iteration++) {
    const sampled: number[] = [];
    while (sampled.length < points.length) {
      const start = Math.floor(rng() * residuals.length);
      for (let offset = 0; offset < 3 && sampled.length < points.length; offset++)
        sampled.push(residuals[(start + offset) % residuals.length]!);
    }
    const simulated = points.map((p, i) => ({ x: p.x, y: intercept + trend * p.x + sampled[i]! }));
    const candidate = slope(simulated);
    if (candidate > 0 && Number.isFinite(candidate)) estimates.push(remaining / candidate);
  }
  return estimates;
}

function coverageOf(valid: ForecastPoint[]): number {
  const span = (valid.at(-1)!.startAt - valid[0]!.startAt) / DAY + 1;
  return valid.length / span;
}

function estimateResult(
  first: ForecastPoint,
  last: ForecastPoint,
  coverage: number,
  trend: number,
  low: number,
  estimate: number,
  high: number,
): CapacityForecast {
  const anchor = last.startAt + DAY;
  return {
    status: 'estimated',
    from: first.startAt,
    to: anchor,
    coverage,
    slopePerDay: trend,
    lowerAt: Math.round(anchor + low * DAY),
    estimateAt: Math.round(anchor + estimate * DAY),
    upperAt: Math.round(anchor + high * DAY),
    method: 'theil-sen-block-bootstrap',
  };
}

/** Conservative disk-only projection. Daily points must represent one unchanged filesystem generation. */
export function forecastCapacity(
  metric: string,
  input: ForecastPoint[],
  now: number,
): CapacityForecast {
  if (metric !== 'disk' || !Number.isSafeInteger(now) || input.length > 90)
    return { status: 'unavailable', reason: 'insufficient' };
  // The input belongs to the caller.
  const days = [...input].sort((a, b) => a.startAt - b.startAt);
  if (invalidDays(days, now)) return { status: 'unavailable', reason: 'insufficient' };
  const valid = days.filter((d) => d.count / d.expected >= 0.8);
  if (valid.length < 14) return { status: 'unavailable', reason: 'insufficient' };
  const first = valid[0]!;
  const last = valid.at(-1)!;
  if (now - (last.startAt + DAY) > 2 * DAY) return { status: 'unavailable', reason: 'stale' };
  const coverage = coverageOf(valid);
  if (coverage < 0.8 || valid.some((p, i) => i > 0 && p.startAt - valid[i - 1]!.startAt > 2 * DAY))
    return { status: 'unavailable', reason: 'insufficient' };
  if (valid.some((d) => d.minTotal !== first.minTotal || d.maxTotal !== first.minTotal))
    return { status: 'unavailable', reason: 'resized' };
  const total = first.minTotal;
  const points = valid.map((d) => ({
    x: (d.startAt - first.startAt) / DAY,
    y: d.usedSum / d.count,
  }));
  if (points.some((p, i) => p.y > total || (i > 0 && points[i - 1]!.y - p.y > total * 0.2)))
    return { status: 'unavailable', reason: 'reset' };
  const trend = slope(points);
  if (!Number.isFinite(trend) || trend <= 0) return { status: 'unavailable', reason: 'no-growth' };
  const remaining = total - points.at(-1)!.y;
  if (remaining <= 0) return { status: 'unavailable', reason: 'uncertain' };
  const estimate = remaining / trend;
  if (estimate > HORIZON_DAYS) return { status: 'unavailable', reason: 'beyond-horizon' };
  const estimates = bootstrap(points, trend, remaining);
  if (estimates.length < 160) return { status: 'unavailable', reason: 'uncertain' };
  // Bootstrap results are local to this calculation.
  const ordered = estimates.sort((a, b) => a - b);
  const low = Math.max(0, Math.min(ordered[20]!, estimate - 1));
  const high = Math.max(ordered[179]!, estimate + 1);
  if (!Number.isFinite(high) || high > HORIZON_DAYS)
    return { status: 'unavailable', reason: 'beyond-horizon' };
  return estimateResult(first, last, coverage, trend, low, estimate, high);
}
