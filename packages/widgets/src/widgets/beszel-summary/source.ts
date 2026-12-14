import { hasControlChars } from '@homora/utils';
import { SourceParseError, type WidgetSourceReader } from '../../source.js';

export type SystemState = 'down' | 'stale' | 'unknown' | 'pending';
export type Counts = {
  up: number;
  down: number;
  paused: number;
  pending: number;
  stale: number;
  unknown: number;
};
export type WorstSystem = {
  id: string;
  name: string;
  state: SystemState;
  cpu: number | null;
  memory: number | null;
  disk: number | null;
  updated: string | null;
};
export type SummaryResult = {
  counts: Counts;
  total: number;
  attention: number;
  worst: WorstSystem[];
  fetchedAt: number;
  stale: boolean;
};

const states = new Set<SystemState>(['down', 'stale', 'unknown', 'pending']);
const countKeys = ['up', 'down', 'paused', 'pending', 'stale', 'unknown'] as const;
/** Same rule as the integration: PocketBase ids plus the legacy `sys…` records. */
const SYSTEM_ID = /^[a-z0-9]{1,64}$/;
type Params = { connectionId: number };

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function metric(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)
  );
}

export const beszelSummarySource: WidgetSourceReader<Params, SummaryResult> = {
  contract: 'beszel-summary',
  cacheTtlMs: 30_000,
  maxCacheEntries: 64,
  parseQuery(query) {
    if (
      Object.keys(query).some((key) => key !== 'connectionId') ||
      !/^[1-9]\d*$/.test(query.connectionId ?? '')
    )
      return null;
    const connectionId = Number(query.connectionId);
    if (!Number.isSafeInteger(connectionId)) return null;
    return {
      cacheKey: String(connectionId),
      cacheTags: [`integration:${connectionId}`],
      params: { connectionId },
    };
  },
  async read(params, context) {
    if (!context.readIntegration) throw new Error('Integration query host unavailable.');
    const raw = await context.readIntegration(params.connectionId, 'host-summary', {});
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SourceParseError();
    const data = raw as Record<string, unknown>;
    const counts = data.counts;
    if (!counts || typeof counts !== 'object' || Array.isArray(counts))
      throw new SourceParseError();
    const tally = counts as Record<string, unknown>;
    if (!countKeys.every((key) => count(tally[key]))) throw new SourceParseError();
    const parsed: Counts = {
      up: tally.up as number,
      down: tally.down as number,
      paused: tally.paused as number,
      pending: tally.pending as number,
      stale: tally.stale as number,
      unknown: tally.unknown as number,
    };
    const attention = parsed.down + parsed.stale + parsed.unknown + parsed.pending;
    if (
      !count(data.total) ||
      data.total !==
        parsed.up + parsed.down + parsed.paused + parsed.pending + parsed.stale + parsed.unknown ||
      data.attention !== attention ||
      !Array.isArray(data.worst) ||
      data.worst.length > 8 ||
      data.worst.length > attention ||
      typeof data.fetchedAt !== 'number' ||
      !Number.isFinite(new Date(data.fetchedAt).getTime()) ||
      typeof data.stale !== 'boolean'
    )
      throw new SourceParseError();
    const worst: WorstSystem[] = data.worst.map((item: unknown) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new SourceParseError();
      const row = item as Record<string, unknown>;
      if (
        typeof row.id !== 'string' ||
        !SYSTEM_ID.test(row.id) ||
        typeof row.name !== 'string' ||
        row.name.length === 0 ||
        row.name.length > 128 ||
        hasControlChars(row.name) ||
        typeof row.state !== 'string' ||
        !states.has(row.state as SystemState) ||
        !metric(row.cpu) ||
        !metric(row.memory) ||
        !metric(row.disk) ||
        (row.updated !== null &&
          (typeof row.updated !== 'string' ||
            row.updated.length > 40 ||
            !Number.isFinite(Date.parse(row.updated))))
      )
        throw new SourceParseError();
      return {
        id: row.id,
        name: row.name,
        state: row.state as SystemState,
        cpu: row.cpu as number | null,
        memory: row.memory as number | null,
        disk: row.disk as number | null,
        updated: row.updated as string | null,
      };
    });
    return {
      counts: parsed,
      total: data.total as number,
      attention,
      worst,
      fetchedAt: data.fetchedAt as number,
      stale: false,
    };
  },
};
