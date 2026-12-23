import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { integrationInstances, monitors, services } from './core-schema.js';

export const agentIdentities = sqliteTable('agent_identities', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  scopes: text('scopes').notNull(),
  revokedAt: integer('revoked_at'),
  createdAt: integer('created_at').notNull(),
});

/**
 * Categories of proposals a person lets an agent's changes apply without review (ADR 0048). An
 * empty table, the default, means every proposal waits for a person.
 */
export const agentAutoApprovals = sqliteTable(
  'agent_auto_approvals',
  {
    agentId: text('agent_id')
      .notNull()
      .references(() => agentIdentities.id, { onDelete: 'cascade' }),
    category: text('category').notNull(),
    enabledBy: text('enabled_by').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.agentId, table.category] }),
    check(
      'agent_auto_approvals_category_check',
      sql`${table.category} IN ('organization','acknowledgement','layout')`,
    ),
  ],
);

export const serviceProposals = sqliteTable(
  'service_proposals',
  {
    id: text('id').primaryKey(),
    authorId: text('author_id').notNull(),
    diff: text('diff').notNull(),
    baseHash: text('base_hash').notNull(),
    baseVersion: integer('base_version').notNull(),
    expiresAt: integer('expires_at').notNull(),
    state: text('state').notNull(),
    createdAt: integer('created_at').notNull(),
    reviewedAt: integer('reviewed_at'),
    reviewer: text('reviewer'),
    batchId: text('batch_id'),
  },
  (table) => [
    index('service_proposals_state_expires_idx').on(table.state, table.expiresAt),
    index('service_proposals_batch_idx').on(table.batchId),
    index('service_proposals_author_idx').on(table.authorId),
    index('service_proposals_created_idx').on(table.createdAt),
  ],
);

export const configVersion = sqliteTable('config_version', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull(),
});

export const auditEvents = sqliteTable(
  'audit_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    proposalId: text('proposal_id'),
    result: text('result').notNull(),
    createdAt: integer('created_at').notNull(),
    // Short, non-sensitive context (for example the browser or the agent name).
    detail: text('detail'),
    ipAddress: text('ip_address'),
  },
  (table) => [
    index('audit_events_created_idx').on(table.createdAt),
    index('audit_events_proposal_action_idx').on(table.proposalId, table.action, table.createdAt),
  ],
);

// Remote Docker discovery identities and their last accepted inventory. Tokens are
// stored only as hashes; the inventory contains the restricted discovery fields.
export const dockerPushSources = sqliteTable('docker_push_sources', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  tokenHash: text('token_hash').notNull().unique(),
  revoked: integer('revoked', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  receivedAt: integer('received_at'),
  inventoryVersion: integer('inventory_version').notNull().default(0),
  inventory: text('inventory'),
  /** Server time of the last accepted report of remote checks (ADR 0045); silence is measured from it. */
  checksReceivedAt: integer('checks_received_at'),
});

// Remote sources with container state turned on (ADR 0036): the row is the opt-in, and it holds
// only the latest reading.
export const dockerPushState = sqliteTable('docker_push_state', {
  sourceId: text('source_id')
    .primaryKey()
    .references(() => dockerPushSources.id, { onDelete: 'cascade' }),
  payload: text('payload'),
  receivedAt: integer('received_at'),
});

/**
 * Checks a remote agent reports running (ADR 0045): what it runs, never where, and its newest
 * accepted result. A row is a suggestion until the user accepts it into `agent_monitors`.
 */
export const agentChecks = sqliteTable(
  'agent_checks',
  {
    sourceId: text('source_id')
      .notNull()
      .references(() => dockerPushSources.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    interval: integer('interval').notNull(),
    /** Whether the agent's latest catalogue still lists it. */
    reported: integer('reported', { mode: 'boolean' }).notNull().default(true),
    reason: text('reason'),
    latencyMs: integer('latency_ms'),
    httpStatus: integer('http_status'),
    certExpiresAt: integer('cert_expires_at'),
    /** The agent's own time of the result; only orders results. */
    agentAt: integer('agent_at'),
    /** Server time the result was accepted; what the monitor records. */
    receivedAt: integer('received_at'),
  },
  (table) => [primaryKey({ columns: [table.sourceId, table.key] })],
);

/** A monitor fed by an agent's check instead of probed by Homora (ADR 0045). */
export const agentMonitors = sqliteTable(
  'agent_monitors',
  {
    monitorId: integer('monitor_id')
      .primaryKey()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    sourceId: text('source_id')
      .notNull()
      .references(() => dockerPushSources.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
  },
  (table) => [uniqueIndex('agent_monitors_source_key_idx').on(table.sourceId, table.key)],
);

/** Suggested hosts the user dismissed, so they do not return on every refresh (per card and guest). */
export const hostSuggestionDismissals = sqliteTable(
  'host_suggestion_dismissals',
  {
    serviceId: integer('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    connectionId: integer('connection_id')
      .notNull()
      .references(() => integrationInstances.id, { onDelete: 'cascade' }),
    node: text('node').notNull(),
    vmid: integer('vmid').notNull(),
    type: text('type').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.serviceId, table.connectionId, table.vmid, table.type] }),
  ],
);

/**
 * Manual service-to-service dependencies: `service_id` depends on `depends_on_id`. Homora's own
 * data (never written to Proxmox). Self links are rejected by the database; cycles are rejected
 * by the application, and every traversal also guards against them.
 */
export const serviceDependencies = sqliteTable(
  'service_dependencies',
  {
    serviceId: integer('service_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    dependsOnId: integer('depends_on_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.serviceId, table.dependsOnId] }),
    index('service_dependencies_target_idx').on(table.dependsOnId),
    check('service_dependencies_no_self', sql`${table.serviceId} <> ${table.dependsOnId}`),
  ],
);

/**
 * Read-only credentials of the phone and watch apps (ADR 0034). Only the hash of the token is
 * stored; revoking a device deletes its row.
 */
export const deviceTokens = sqliteTable('device_tokens', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  createdAt: integer('created_at').notNull(),
  lastUsedAt: integer('last_used_at'),
});

/** A separate credential for a phone's review access, never shared with the watch. */
export const deviceReviewTokens = sqliteTable('device_review_tokens', {
  id: text('id').primaryKey(),
  deviceId: text('device_id')
    .notNull()
    .references(() => deviceTokens.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  createdAt: integer('created_at').notNull(),
  lastUsedAt: integer('last_used_at'),
});
