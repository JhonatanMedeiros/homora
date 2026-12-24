/**
 * Traffic history. Interface totals name no client and are kept by connection and network device.
 * Per client rows hang from the sighting they were counted on, so whatever removes a sighting
 * (consent history erased, device removed, connection deleted, expiry) removes its traffic too.
 */
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { integrationInstances } from './core-schema.js';
import { inventoryDeviceSightings } from './inventory-schema.js';

const connectionId = () =>
  integer('connection_id').references(() => integrationInstances.id, { onDelete: 'cascade' });
const sightingId = () =>
  integer('sighting_id').references(() => inventoryDeviceSightings.id, { onDelete: 'cascade' });

/** A person's choice to record the traffic of one connection; off without a row. */
export const networkTrafficSources = sqliteTable('network_traffic_sources', {
  connectionId: connectionId().primaryKey(),
  recording: integer('recording', { mode: 'boolean' }).notNull().default(false),
  /**
   * The last counters read, which the next ones are compared with. JSON validated on read; cleared
   * when recording stops and when the connection changes, so no window spans either.
   */
  sample: text('sample'),
  attemptedAt: integer('attempted_at'),
  /** Why the last attempt read nothing. */
  failure: text('failure'),
});

/**
 * Bytes a network device received and sent inside one bucket of a resolution. The key starts with
 * time so that what is written and what expires each sit together: keyed by device first, every
 * reading rewrote one index page per device, several times more on the disk.
 */
export const networkTrafficBuckets = sqliteTable(
  'network_traffic_buckets',
  {
    connectionId: connectionId().notNull(),
    device: text('device').notNull(),
    /** The bucket's size in seconds. */
    resolution: integer('resolution').notNull(),
    /** Unix milliseconds at the bucket's start, aligned in UTC. */
    startAt: integer('start_at').notNull(),
    rxBytes: integer('rx_bytes').notNull(),
    txBytes: integer('tx_bytes').notNull(),
    /** How much time those bytes were measured over; a bucket with none has no row. */
    coveredMs: integer('covered_ms').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resolution, table.startAt, table.connectionId, table.device] }),
  ],
);

/** The last per client counters of a sighting. */
export const networkClientCounters = sqliteTable('network_client_counters', {
  sightingId: sightingId().primaryKey(),
  observedAt: integer('observed_at').notNull(),
  downloadBytes: integer('download_bytes').notNull(),
  uploadBytes: integer('upload_bytes').notNull(),
  connectedSeconds: integer('connected_seconds'),
});

export const networkClientTraffic = sqliteTable(
  'network_client_traffic',
  {
    sightingId: sightingId().notNull(),
    startAt: integer('start_at').notNull(),
    downloadBytes: integer('download_bytes').notNull(),
    uploadBytes: integer('upload_bytes').notNull(),
    coveredMs: integer('covered_ms').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.sightingId, table.startAt] }),
    index('network_client_traffic_expiry_idx').on(table.startAt),
  ],
);
