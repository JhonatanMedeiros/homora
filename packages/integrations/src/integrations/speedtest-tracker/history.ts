/**
 * `GET /api/v1/results` of Speedtest Tracker. Field names, the paginator and the status list are
 * those of its sources at v1.15.3. `download` and `upload` are bytes per second and `download_bits`
 * the same in bits; `data.timestamp` carries its zone, while `created_at` has none and is stored in
 * the application's time zone, UTC unless `APP_TIMEZONE` says otherwise.
 */
import { SPEEDTEST_MAX_PAGES, SPEEDTEST_STATUSES } from '@homora/shared';
import type { IntegrationTransport } from '../../backend.js';
import type { NetworkReadFailure } from '../../network-clients.js';
import {
  type SpeedtestHistoryPage,
  type SpeedtestHistoryQuery,
  type SpeedtestResult,
  type SpeedtestStatus,
} from '../../speedtest-history.js';

export const HISTORY_PAGE_SIZE = 25;
/** Without it a wrong token is answered with a redirect to the sign-in page instead of 401. */
export const ACCEPT = 'application/json';
/** A result carries the full test payload, which is mostly fields that are not read. */
const MAX_BODY_BYTES = 1_000_000;

/** Fixed messages only: the service's text never reaches them. */
export class SpeedtestHistoryError extends Error {
  readonly networkFailure: NetworkReadFailure;
  constructor(failure: NetworkReadFailure) {
    super('Could not read the Speedtest Tracker history.');
    this.name = 'SpeedtestHistoryError';
    this.networkFailure = failure;
  }
}

export const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const within = (value: unknown, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
const whole = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

export const ZONED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/;
const ZONELESS = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/;
/**
 * The service compares the period with `created_at` in its own `APP_TIMEZONE`, which may be up to
 * 12 h behind UTC: ask for that much more, and drop here what is older than the period.
 */
const ZONE_SLACK_MS = 12 * 3_600_000;

/** Unix milliseconds of a time that states its zone, or of the zoneless form read as UTC. */
function timeOf(value: unknown): number | null {
  if (typeof value !== 'string' || value.length > 40) return null;
  const local = ZONELESS.exec(value);
  const text = local ? `${local[1]}T${local[2]}Z` : ZONED.test(value) ? value : null;
  const time = text === null ? Number.NaN : Date.parse(text);
  return Number.isFinite(time) && time >= 0 ? time : null;
}

const statusOf = (value: unknown): SpeedtestStatus =>
  SPEEDTEST_STATUSES.find((status) => status === value) ?? 'unknown';

/** Bits per second, from `*_bits` or from the bytes per second it is computed from. */
function bitsOf(bits: unknown, bytes: unknown): number | null {
  const given = within(bits, 1e13);
  if (given !== null) return given;
  const perSecond = within(bytes, 1e13);
  return perSecond === null ? null : perSecond * 8;
}

function resultOf(value: unknown): SpeedtestResult | null {
  const row = record(value);
  const id = whole(row?.id);
  if (!row || id === null) return null;
  const data = record(row.data);
  return {
    id,
    status: statusOf(row.status),
    at: timeOf(data?.timestamp) ?? timeOf(row.created_at),
    downloadBps: bitsOf(row.download_bits, row.download),
    uploadBps: bitsOf(row.upload_bits, row.upload),
    pingMs: within(row.ping, 100_000),
    jitterMs: within(record(data?.ping)?.jitter, 100_000),
  };
}

/** `since` is checked here too: the service is asked for the period, not trusted to keep to it. */
function pageOf(body: unknown, page: number, since: number | null): SpeedtestHistoryPage {
  const top = record(body);
  const meta = record(top?.meta);
  const claimedPages = whole(meta?.last_page);
  const claimedTotal = whole(meta?.total);
  if (!Array.isArray(top?.data) || top.data.length > HISTORY_PAGE_SIZE)
    throw new SpeedtestHistoryError('unavailable');
  if (claimedPages === null || claimedTotal === null)
    throw new SpeedtestHistoryError('unavailable');
  // A test queued while pages are turned moves the list by one; the same id is listed once.
  const results = new Map<number, SpeedtestResult>();
  let older = false;
  for (const row of top.data) {
    const result = resultOf(row);
    if (!result) continue;
    if (since !== null) {
      // Without a time it cannot be placed in the period.
      if (result.at === null) continue;
      if (result.at < since) {
        older = true;
        continue;
      }
    }
    results.set(result.id, result);
  }
  // Newest first: past a test older than the period there is nothing left of it.
  const end = older
    ? results.size > 0
      ? page
      : page - 1
    : Math.min(claimedPages, SPEEDTEST_MAX_PAGES);
  const lastPage = Math.max(1, end);
  const counted = older ? (page - 1) * HISTORY_PAGE_SIZE + results.size : claimedTotal;
  return {
    results: [...results.values()],
    page,
    lastPage,
    total: Math.min(counted, lastPage * HISTORY_PAGE_SIZE),
  };
}

/** The connection URL may carry a path, where the application is published under one. */
export async function readSpeedtestHistory(
  transport: IntegrationTransport,
  connection: { url: string; token: string },
  { page, since }: SpeedtestHistoryQuery,
): Promise<SpeedtestHistoryPage> {
  const url = new URL(connection.url);
  const query = new URLSearchParams({
    'page[size]': String(HISTORY_PAGE_SIZE),
    'page[number]': String(page),
    sort: '-created_at',
  });
  if (since !== null)
    query.set(
      'filter[start_at]',
      new Date(Math.max(0, since - ZONE_SLACK_MS)).toISOString().slice(0, 19).replace('T', ' '),
    );
  let response;
  try {
    response = await transport({
      origin: url.origin,
      path: `${url.pathname.replace(/\/+$/, '')}/api/v1/results?${query}`,
      authorization: `Bearer ${connection.token}`,
      accept: ACCEPT,
      maxBodyBytes: MAX_BODY_BYTES,
    });
  } catch {
    throw new SpeedtestHistoryError('unavailable');
  }
  if (response.status === 401 || response.status === 403) throw new SpeedtestHistoryError('auth');
  if (response.status === 429) throw new SpeedtestHistoryError('rate-limited');
  if (response.status !== 200) throw new SpeedtestHistoryError('unavailable');
  return pageOf(response.body, page, since);
}
