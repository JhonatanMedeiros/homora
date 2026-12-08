/** A bucket records coverage as well as values so gaps cannot masquerade as zero usage. */
export type CapacityPoint = { at: number; used: number; total: number };
export type CapacityBucket = {
  start: number;
  end: number;
  count: number;
  expected: number;
  min: number;
  max: number;
  usedSum: number;
  totalSum: number;
  minTotal: number;
  maxTotal: number;
};

function validatePoint(point: CapacityPoint, start: number, end: number) {
  if (
    !Number.isSafeInteger(point.at) ||
    point.at < start ||
    point.at >= end ||
    !Number.isFinite(point.used) ||
    point.used < 0 ||
    !Number.isFinite(point.total) ||
    point.total <= 0
  )
    throw new Error('Invalid capacity point');
}

function validateBucket(start: number, durationMs: number, intervalMs: number) {
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(durationMs) ||
    !Number.isSafeInteger(intervalMs) ||
    durationMs <= 0 ||
    intervalMs <= 0 ||
    durationMs % intervalMs !== 0 ||
    !Number.isSafeInteger(start + durationMs)
  )
    throw new Error('Invalid capacity bucket');
}

/** Aggregate readings from one series only; duplicates, invalid readings and other buckets are rejected. */
export function aggregateCapacity(
  points: CapacityPoint[],
  start: number,
  durationMs: number,
  intervalMs: number,
): CapacityBucket | null {
  validateBucket(start, durationMs, intervalMs);
  const end = start + durationMs;
  const slots = new Set<number>();
  let min = Infinity;
  let max = -Infinity;
  let usedSum = 0;
  let totalSum = 0;
  let minTotal = Infinity;
  let maxTotal = 0;
  for (const point of points) {
    validatePoint(point, start, end);
    const slot = Math.floor((point.at - start) / intervalMs);
    if (slots.has(slot)) throw new Error('Duplicate capacity slot');
    slots.add(slot);
    const fraction = point.used / point.total;
    min = Math.min(min, fraction);
    max = Math.max(max, fraction);
    usedSum += point.used;
    totalSum += point.total;
    minTotal = Math.min(minTotal, point.total);
    maxTotal = Math.max(maxTotal, point.total);
    if (!Number.isFinite(fraction) || !Number.isFinite(usedSum) || !Number.isFinite(totalSum))
      throw new TypeError('Capacity aggregate overflow');
  }
  if (slots.size === 0) return null;
  return {
    start,
    end,
    count: slots.size,
    expected: durationMs / intervalMs,
    min,
    max,
    usedSum,
    totalSum,
    minTotal,
    maxTotal,
  };
}
