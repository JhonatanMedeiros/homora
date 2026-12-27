/** Vocabulary and limits of the traffic history of a network source. */

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * How long each size of bucket is kept. Every sample is added to all three, so dropping a finer one
 * loses nothing from the coarser ones.
 */
export const TRAFFIC_RETENTION = [
  { seconds: 60, keepMs: DAY_MS },
  { seconds: 300, keepMs: 7 * DAY_MS },
  { seconds: 3600, keepMs: 90 * DAY_MS },
] as const;

export const TRAFFIC_PERIODS = ['1h', '24h', '7d', '30d', '90d'] as const;
export type TrafficPeriod = (typeof TRAFFIC_PERIODS)[number];

/** The stored bucket each period reads and the size of one point drawn from them. */
export const TRAFFIC_VIEWS: Record<
  TrafficPeriod,
  { spanMs: number; bucketSeconds: number; stepSeconds: number }
> = {
  '1h': { spanMs: HOUR_MS, bucketSeconds: 60, stepSeconds: 60 },
  '24h': { spanMs: DAY_MS, bucketSeconds: 60, stepSeconds: 900 },
  '7d': { spanMs: 7 * DAY_MS, bucketSeconds: 300, stepSeconds: 900 },
  '30d': { spanMs: 30 * DAY_MS, bucketSeconds: 3600, stepSeconds: 6 * 3600 },
  '90d': { spanMs: 90 * DAY_MS, bucketSeconds: 3600, stepSeconds: 12 * 3600 },
};

/** Per client traffic is identifiable, so it is kept only as long as the rest of that history. */
export const CONSUMER_PERIODS = ['1h', '24h'] as const;
export type ConsumerPeriod = (typeof CONSUMER_PERIODS)[number];

export const TRAFFIC_LIMITS = {
  /** How often interface counters are read. */
  sampleSeconds: 60,
  /** A longer window than this says nothing about when the bytes moved: it is left out. */
  maxGapSeconds: 150,
  /** Network devices kept per connection, so that one source cannot grow the history unbounded. */
  devices: 16,
  clientBucketSeconds: 300,
  consumers: 10,
} as const;

/** Why the last window of a device added nothing to the history. */
export const TRAFFIC_SKIPS = [
  'device-changed',
  'restarted',
  'uptime-mismatch',
  'reset',
  'unverifiable',
  'gap',
] as const;
export type TrafficSkip = (typeof TRAFFIC_SKIPS)[number];

/** What a speed-test service may say about one of its tests. */
export const SPEEDTEST_STATUSES = [
  'completed',
  'failed',
  'skipped',
  'waiting',
  'started',
  'running',
  'checking',
  'benchmarking',
  'unknown',
] as const;
export type SpeedtestStatus = (typeof SPEEDTEST_STATUSES)[number];

/** The newest pages of speed tests offered, whatever the service says it keeps. */
export const SPEEDTEST_MAX_PAGES = 400;

/** The period filter of the speed-test history, in days; without one, all the service keeps. */
export const SPEEDTEST_DAYS = ['7', '30', '90'] as const;
export type SpeedtestDays = (typeof SPEEDTEST_DAYS)[number];
