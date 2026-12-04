import { z } from 'zod';
import type { CheckType, ImportPlan } from '@homora/shared';
import { dto } from './common.js';
import { defineRoute } from './route.js';

export type AddressNote = 'loopback' | 'internal-name';
/** A container with an address label, as a suggested card. */
export type DiscoveryEntry = {
  id: string;
  container: string;
  group: string;
  url: string;
  note?: AddressNote;
};
/** A container that was read but has no address label; informational only. */
export type SkippedContainer = { id: string; container: string };
export type RejectedContainer = { id: string; container: string; code: string };
type Suggestions = {
  scanned: number;
  entries: DiscoveryEntry[];
  skipped?: SkippedContainer[];
  skippedTotal?: number;
  rejected?: RejectedContainer[];
  version: number;
  plan: ImportPlan;
};
export type LocalDiscovery = { enabled: false } | ({ enabled: true } & Suggestions);
export type SourceSuggestions = Suggestions & {
  source: { id: string; name: string; receivedAt: number | null; version: number };
};
export type ReviewResult = {
  id: string;
  container: string;
  status: 'created' | 'duplicate' | 'rejected' | 'missing';
  code?: string;
};
/** What a confirmation would apply now (`preview`), or what it created. */
export type DiscoveryImport =
  | { version: number; fingerprint: string; plan: ImportPlan; results: ReviewResult[] }
  | { created: number; plan: ImportPlan; results: ReviewResult[] };
export type PushSource = {
  id: string;
  name: string;
  revoked: number;
  receivedAt: number | null;
  stale: boolean;
  /** Set when container state is turned on for this source. */
  state?: { receivedAt: number | null };
  /** When the agent last reported its checks (ADR 0045). */
  checksReceivedAt?: number | null;
  /** Monitors this agent feeds, deleted with the source. */
  agentMonitors?: number;
  /** The agent feeds monitors but stopped reporting its checks. */
  checksSilent?: boolean;
};
/** A new source's id and the token its agent sends; the token is shown once. */
export type IssuedPushSource = { id: string; token: string };
/** One check an agent reports: what it runs, never where. */
export type AgentCheck = {
  key: string;
  name: string;
  type: CheckType;
  interval: number;
  reported: boolean;
  monitorId: number | null;
  lastResult: {
    status: 'available' | 'unavailable' | 'unknown';
    reason: string;
    latencyMs: number | null;
    httpStatus: number | null;
    receivedAt: number;
    stale: boolean;
  } | null;
};
/** Whether this host's container state is read, and which remote sources send theirs. */
export type ContainerStateSettings = {
  local: { configured: boolean; enabled: boolean };
  sources: { id: string; receivedAt: number | null }[];
};

const sourceParams = z.strictObject({ id: z.string().regex(/^[a-f0-9]{32}$/u) });
const stateBody = z.object({ enabled: z.boolean() }).strict();
/** Per-container edits of the suggested name, group and address; checked by the server. */
export type ReviewOverrides = Record<string, Partial<Record<'name' | 'group' | 'url', string>>>;

/**
 * Docker discovery. Listing never persists anything; importing re-reads Docker on the server, so
 * the browser only ever sends container ids and the edits a person made.
 */
export const discovery = {
  local: defineRoute({
    method: 'GET',
    path: '/api/discovery',
    access: 'session',
    response: dto<LocalDiscovery>(),
  }),
  importLocal: defineRoute({
    method: 'POST',
    path: '/api/discovery/import',
    access: 'session',
    body: dto<{
      ids: string[];
      keepPrivate?: boolean;
      expectedVersion?: number;
      overrides?: ReviewOverrides;
      preview?: boolean;
      fingerprint?: string;
    }>(),
    response: dto<DiscoveryImport>(),
  }),
  state: defineRoute({
    method: 'GET',
    path: '/api/discovery/state',
    access: 'session',
    response: dto<ContainerStateSettings>(),
  }),
  setLocalState: defineRoute({
    method: 'PUT',
    path: '/api/discovery/state',
    access: 'session',
    body: stateBody,
    response: null,
  }),
  sources: defineRoute({
    method: 'GET',
    path: '/api/discovery/sources',
    access: 'session',
    response: z.looseObject({ sources: z.array(dto<PushSource>()) }),
  }),
  createSource: defineRoute({
    method: 'POST',
    path: '/api/discovery/sources',
    access: 'session',
    body: z.object({ name: z.string().trim().min(1).max(80) }).strict(),
    response: dto<IssuedPushSource>(),
    status: 201,
  }),
  setSourceState: defineRoute({
    method: 'PUT',
    path: '/api/discovery/sources/:id/state',
    access: 'session',
    params: sourceParams,
    body: stateBody,
    response: null,
  }),
  rotateSource: defineRoute({
    method: 'POST',
    path: '/api/discovery/sources/:id/rotate',
    access: 'session',
    params: sourceParams,
    response: z.looseObject({ token: z.string() }),
  }),
  revokeSource: defineRoute({
    method: 'POST',
    path: '/api/discovery/sources/:id/revoke',
    access: 'session',
    params: sourceParams,
    response: null,
  }),
  removeSource: defineRoute({
    method: 'DELETE',
    path: '/api/discovery/sources/:id',
    access: 'session',
    params: sourceParams,
    response: null,
  }),
  sourceSuggestions: defineRoute({
    method: 'GET',
    path: '/api/discovery/sources/:id/suggestions',
    access: 'session',
    params: sourceParams,
    response: dto<SourceSuggestions>(),
  }),
  sourceChecks: defineRoute({
    method: 'GET',
    path: '/api/discovery/sources/:id/checks',
    access: 'session',
    params: sourceParams,
    response: z.looseObject({
      receivedAt: z.number().nullable(),
      checks: z.array(dto<AgentCheck>()),
    }),
  }),
  acceptCheck: defineRoute({
    method: 'POST',
    path: '/api/discovery/sources/:id/checks/:key/accept',
    access: 'session',
    // The key is checked by the server against the agent-check rules.
    params: z.strictObject({ id: z.string().regex(/^[a-f0-9]{32}$/u), key: z.string() }),
    response: z.looseObject({ monitorId: z.number() }),
    status: 201,
  }),
  importSource: defineRoute({
    method: 'POST',
    path: '/api/discovery/sources/:id/import',
    access: 'session',
    params: sourceParams,
    body: dto<{
      ids: string[];
      inventoryVersion: number;
      // A preview evaluates the selection before there is a version to confirm.
      expectedVersion?: number;
      keepPrivate?: boolean;
      overrides?: ReviewOverrides;
      preview?: boolean;
      fingerprint?: string;
    }>(),
    response: dto<DiscoveryImport>(),
  }),
};

/**
 * What a Docker agent sends with its push token, never a browser: no origin, JSON only. Each body
 * is checked by the store it feeds.
 */
const machinePush = (path: string) =>
  defineRoute({ method: 'POST', path, access: 'machine-push', body: z.unknown(), response: null });

export const dockerPush = {
  inventory: machinePush('/docker-push/inventory'),
  state: machinePush('/docker-push/state'),
  checks: machinePush('/docker-push/checks'),
};
