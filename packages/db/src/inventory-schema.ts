/**
 * Physical inventory. Every record has a row id that is never reused and an opaque `uid` that
 * links, labels and files name, so nothing is ever recognised by a name, address or serial.
 * History rows keep a name snapshot and drop the reference when the other side is deleted.
 */
import { sql } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { integrationInstances, monitors } from './core-schema.js';

const id = () => integer('id').primaryKey({ autoIncrement: true });
const uid = () => text('uid').notNull().unique();
const version = () => integer('version').notNull().default(1);
const timestamps = () => ({
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const inventoryCategories = sqliteTable(
  'inventory_categories',
  {
    id: id(),
    uid: uid(),
    /** Set on the starter categories, whose names are translated while `name` is empty. */
    key: text('key').unique(),
    name: text('name').notNull().default(''),
    kind: text('kind', { enum: ['equipment', 'component'] }).notNull(),
    /** JSON array of `{ key, label, unit }`. */
    fields: text('fields').notNull().default('[]'),
    version: version(),
    ...timestamps(),
  },
  (table) => [check('inventory_categories_kind', sql`${table.kind} IN ('equipment','component')`)],
);

export const inventoryLocations = sqliteTable(
  'inventory_locations',
  {
    id: id(),
    uid: uid(),
    name: text('name').notNull(),
    parentId: integer('parent_id').references((): AnySQLiteColumn => inventoryLocations.id, {
      onDelete: 'restrict',
    }),
    note: text('note').notNull().default(''),
    version: version(),
    ...timestamps(),
  },
  (table) => [index('inventory_locations_parent_idx').on(table.parentId)],
);

export const inventoryAssets = sqliteTable(
  'inventory_assets',
  {
    id: id(),
    uid: uid(),
    kind: text('kind', { enum: ['equipment', 'component'] }).notNull(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => inventoryCategories.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    manufacturer: text('manufacturer').notNull().default(''),
    model: text('model').notNull().default(''),
    serial: text('serial').notNull().default(''),
    assetTag: text('asset_tag').notNull().default(''),
    supplier: text('supplier').notNull().default(''),
    purchaseDate: text('purchase_date'),
    /** Minor units of `currency`; null is unknown and 0 is free. */
    amountMinor: integer('amount_minor'),
    currency: text('currency'),
    warrantyUntil: text('warranty_until'),
    notes: text('notes').notNull().default(''),
    locationId: integer('location_id').references(() => inventoryLocations.id, {
      onDelete: 'set null',
    }),
    locationNote: text('location_note').notNull().default(''),
    /** JSON array of `{ key, label, unit, value }`; kept when the category changes. */
    specs: text('specs').notNull().default('[]'),
    lifecycle: text('lifecycle', { enum: ['planned', 'active', 'repair', 'retired'] })
      .notNull()
      .default('active'),
    nextReview: text('next_review'),
    archivedAt: integer('archived_at'),
    /** The day it stopped being used (retired or archived); energy stops counting there. */
    endedOn: text('ended_on'),
    version: version(),
    ...timestamps(),
  },
  (table) => [
    index('inventory_assets_archived_name_idx').on(table.archivedAt, table.name),
    index('inventory_assets_category_idx').on(table.categoryId),
    index('inventory_assets_location_idx').on(table.locationId),
    index('inventory_assets_warranty_idx').on(table.warrantyUntil),
    index('inventory_assets_review_idx').on(table.nextReview),
    index('inventory_assets_serial_idx').on(table.serial),
    index('inventory_assets_tag_idx').on(table.assetTag),
    check('inventory_assets_kind', sql`${table.kind} IN ('equipment','component')`),
    check(
      'inventory_assets_lifecycle',
      sql`${table.lifecycle} IN ('planned','active','repair','retired')`,
    ),
    check(
      'inventory_assets_amount',
      sql`${table.amountMinor} IS NULL OR ${table.currency} IS NOT NULL`,
    ),
  ],
);

export const inventoryInstallations = sqliteTable(
  'inventory_installations',
  {
    id: id(),
    componentId: integer('component_id').references(() => inventoryAssets.id, {
      onDelete: 'set null',
    }),
    componentName: text('component_name').notNull(),
    hostId: integer('host_id').references(() => inventoryAssets.id, { onDelete: 'set null' }),
    hostName: text('host_name').notNull(),
    slot: text('slot').notNull().default(''),
    note: text('note').notNull().default(''),
    installedOn: text('installed_on').notNull(),
    removedOn: text('removed_on'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('inventory_installations_active_idx')
      .on(table.componentId)
      .where(sql`${table.removedOn} IS NULL`),
    uniqueIndex('inventory_installations_slot_idx')
      .on(table.hostId, table.slot)
      .where(sql`${table.removedOn} IS NULL AND ${table.slot} <> ''`),
    index('inventory_installations_host_idx').on(table.hostId),
    index('inventory_installations_component_idx').on(table.componentId),
  ],
);

/**
 * Each period a record was out of use: from retirement or archiving until restoration. The last day
 * in use and the first day back both count; energy is not counted on the days between. Records
 * stopped before this table existed have their open period from `ended_on` and no closed ones.
 */
export const inventoryStoppages = sqliteTable(
  'inventory_stoppages',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    stoppedOn: text('stopped_on').notNull(),
    /** Null while the record is still out of use. */
    restoredOn: text('restored_on'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('inventory_stoppages_asset_idx').on(table.assetId, table.stoppedOn),
    uniqueIndex('inventory_stoppages_open_idx')
      .on(table.assetId)
      .where(sql`${table.restoredOn} IS NULL`),
    check(
      'inventory_stoppages_order',
      sql`${table.restoredOn} IS NULL OR ${table.restoredOn} >= ${table.stoppedOn}`,
    ),
  ],
);

export const inventoryMaintenance = sqliteTable(
  'inventory_maintenance',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    performedOn: text('performed_on').notNull(),
    summary: text('summary').notNull(),
    details: text('details').notNull().default(''),
    nextReview: text('next_review'),
    author: text('author').notNull(),
    ...timestamps(),
    version: version(),
  },
  (table) => [index('inventory_maintenance_asset_idx').on(table.assetId, table.performedOn)],
);

export const inventoryMaintenanceParts = sqliteTable(
  'inventory_maintenance_parts',
  {
    id: id(),
    maintenanceId: integer('maintenance_id')
      .notNull()
      .references(() => inventoryMaintenance.id, { onDelete: 'cascade' }),
    assetId: integer('asset_id').references(() => inventoryAssets.id, { onDelete: 'set null' }),
    label: text('label').notNull(),
  },
  (table) => [
    index('inventory_maintenance_parts_record_idx').on(table.maintenanceId),
    index('inventory_maintenance_parts_asset_idx').on(table.assetId),
  ],
);

export const inventoryMonitorLinks = sqliteTable(
  'inventory_monitor_links',
  {
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
    /** Null for a link stored before dates were kept: it shows nothing about the past. */
    linkedAt: integer('linked_at'),
    /** Since when it has been the availability indicator, on the same terms. */
    primarySince: integer('primary_since'),
  },
  (table) => [
    primaryKey({ columns: [table.assetId, table.monitorId] }),
    uniqueIndex('inventory_monitor_links_primary_idx')
      .on(table.assetId)
      .where(sql`${table.isPrimary} = 1`),
    index('inventory_monitor_links_monitor_idx').on(table.monitorId),
  ],
);

/** A source a person approved for an asset: evidence of where its data was seen, never authority. */
export const inventorySourceLinks = sqliteTable(
  'inventory_source_links',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    /** The integration type of the connection, kept to explain where the data came from. */
    provider: text('provider').notNull(),
    connectionId: integer('connection_id')
      .notNull()
      .references(() => integrationInstances.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    label: text('label').notNull(),
    observedAt: integer('observed_at').notNull(),
    approvedAt: integer('approved_at').notNull(),
    /** Set when the connection changed, so the identity has to be confirmed again. */
    staleAt: integer('stale_at'),
  },
  (table) => [
    uniqueIndex('inventory_source_links_identity_idx').on(table.connectionId, table.externalId),
    index('inventory_source_links_asset_idx').on(table.assetId),
  ],
);

export const inventoryDismissals = sqliteTable(
  'inventory_dismissals',
  {
    connectionId: integer('connection_id')
      .notNull()
      .references(() => integrationInstances.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    label: text('label').notNull(),
    dismissedAt: integer('dismissed_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.connectionId, table.externalId] })],
);

export const inventoryRacks = sqliteTable(
  'inventory_racks',
  {
    id: id(),
    uid: uid(),
    name: text('name').notNull(),
    locationId: integer('location_id').references(() => inventoryLocations.id, {
      onDelete: 'set null',
    }),
    heightU: integer('height_u').notNull(),
    version: version(),
    ...timestamps(),
  },
  (table) => [
    index('inventory_racks_location_idx').on(table.locationId),
    check('inventory_racks_height', sql`${table.heightU} BETWEEN 1 AND 100`),
  ],
);

export const inventoryPlacements = sqliteTable(
  'inventory_placements',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    rackId: integer('rack_id')
      .notNull()
      .references(() => inventoryRacks.id, { onDelete: 'cascade' }),
    /** Lowest unit occupied, counted from 1 at the bottom. */
    startU: integer('start_u').notNull(),
    heightU: integer('height_u').notNull(),
    releasedAt: integer('released_at'),
  },
  (table) => [
    uniqueIndex('inventory_placements_active_idx')
      .on(table.assetId)
      .where(sql`${table.releasedAt} IS NULL`),
    index('inventory_placements_rack_idx').on(table.rackId),
    check('inventory_placements_units', sql`${table.startU} >= 1 AND ${table.heightU} >= 1`),
  ],
);

/** A context in which addresses must be unique; two of them may overlap on purpose. */
export const inventoryNetworks = sqliteTable('inventory_networks', {
  id: id(),
  uid: uid(),
  name: text('name').notNull().unique(),
  note: text('note').notNull().default(''),
  version: version(),
  ...timestamps(),
});

export const inventoryVlans = sqliteTable(
  'inventory_vlans',
  {
    id: id(),
    uid: uid(),
    networkId: integer('network_id')
      .notNull()
      .references(() => inventoryNetworks.id, { onDelete: 'cascade' }),
    tag: integer('tag').notNull(),
    name: text('name').notNull(),
    note: text('note').notNull().default(''),
    version: version(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex('inventory_vlans_tag_idx').on(table.networkId, table.tag),
    check('inventory_vlans_range', sql`${table.tag} BETWEEN 1 AND 4094`),
  ],
);

export const inventorySubnets = sqliteTable(
  'inventory_subnets',
  {
    id: id(),
    uid: uid(),
    networkId: integer('network_id')
      .notNull()
      .references(() => inventoryNetworks.id, { onDelete: 'cascade' }),
    vlanId: integer('vlan_id').references(() => inventoryVlans.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    cidr: text('cidr').notNull(),
    gateway: text('gateway'),
    note: text('note').notNull().default(''),
    version: version(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex('inventory_subnets_cidr_idx').on(table.networkId, table.cidr),
    index('inventory_subnets_vlan_idx').on(table.vlanId),
  ],
);

export const inventoryAddresses = sqliteTable(
  'inventory_addresses',
  {
    id: id(),
    uid: uid(),
    networkId: integer('network_id')
      .notNull()
      .references(() => inventoryNetworks.id, { onDelete: 'cascade' }),
    subnetId: integer('subnet_id')
      .notNull()
      .references(() => inventorySubnets.id, { onDelete: 'cascade' }),
    address: text('address').notNull(),
    /** Fixed-width form of the number, for ordering and uniqueness. */
    addressKey: text('address_key').notNull(),
    assetId: integer('asset_id').references(() => inventoryAssets.id, { onDelete: 'set null' }),
    status: text('status', { enum: ['reserved', 'assigned'] }).notNull(),
    label: text('label').notNull().default(''),
    note: text('note').notNull().default(''),
    releasedAt: integer('released_at'),
    version: version(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex('inventory_addresses_active_idx')
      .on(table.networkId, table.addressKey)
      .where(sql`${table.releasedAt} IS NULL`),
    index('inventory_addresses_subnet_idx').on(table.subnetId, table.addressKey),
    index('inventory_addresses_asset_idx').on(table.assetId),
    check('inventory_addresses_status', sql`${table.status} IN ('reserved','assigned')`),
  ],
);

/** The price of a kilowatt-hour from a date, for the whole installation, one history per currency. */
export const inventoryTariffs = sqliteTable(
  'inventory_tariffs',
  {
    id: id(),
    currency: text('currency').notNull(),
    effectiveFrom: text('effective_from').notNull(),
    rateMicro: integer('rate_micro').notNull(),
    note: text('note').notNull().default(''),
  },
  (table) => [
    uniqueIndex('inventory_tariffs_date_idx').on(table.currency, table.effectiveFrom),
    check('inventory_tariffs_rate', sql`${table.rateMicro} >= 0`),
  ],
);

export const inventoryConsumption = sqliteTable(
  'inventory_consumption',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    effectiveFrom: text('effective_from').notNull(),
    wattsMilli: integer('watts_milli'),
    hoursCenti: integer('hours_centi'),
    currency: text('currency'),
    note: text('note').notNull().default(''),
  },
  (table) => [
    uniqueIndex('inventory_consumption_date_idx').on(table.assetId, table.effectiveFrom),
    check(
      'inventory_consumption_hours',
      sql`${table.hoursCenti} IS NULL OR ${table.hoursCenti} BETWEEN 0 AND 2400`,
    ),
    check(
      'inventory_consumption_watts',
      sql`${table.wattsMilli} IS NULL OR ${table.wattsMilli} >= 0`,
    ),
  ],
);

/** Watts a person read on a meter; shown apart from the estimate. */
export const inventoryReadings = sqliteTable(
  'inventory_readings',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    readOn: text('read_on').notNull(),
    wattsMilli: integer('watts_milli').notNull(),
    note: text('note').notNull().default(''),
  },
  (table) => [index('inventory_readings_asset_idx').on(table.assetId, table.readOn)],
);

export const inventoryDiagrams = sqliteTable('inventory_diagrams', {
  id: id(),
  uid: uid(),
  name: text('name').notNull(),
  version: version(),
  ...timestamps(),
});

export const inventoryDiagramNodes = sqliteTable(
  'inventory_diagram_nodes',
  {
    diagramId: integer('diagram_id')
      .notNull()
      .references(() => inventoryDiagrams.id, { onDelete: 'cascade' }),
    nodeId: text('node_id').notNull(),
    kind: text('kind', { enum: ['asset', 'service', 'text', 'group'] }).notNull(),
    assetId: integer('asset_id').references(() => inventoryAssets.id, { onDelete: 'set null' }),
    monitorId: integer('monitor_id').references(() => monitors.id, { onDelete: 'set null' }),
    /** A note's text, a group's title, or the last known name of a reference. */
    label: text('label').notNull().default(''),
    x: integer('x').notNull(),
    y: integer('y').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.diagramId, table.nodeId] }),
    index('inventory_diagram_nodes_asset_idx').on(table.assetId),
    index('inventory_diagram_nodes_monitor_idx').on(table.monitorId),
  ],
);

export const inventoryDiagramEdges = sqliteTable(
  'inventory_diagram_edges',
  {
    diagramId: integer('diagram_id')
      .notNull()
      .references(() => inventoryDiagrams.id, { onDelete: 'cascade' }),
    edgeId: text('edge_id').notNull(),
    fromNode: text('from_node').notNull(),
    toNode: text('to_node').notNull(),
    label: text('label').notNull().default(''),
  },
  (table) => [primaryKey({ columns: [table.diagramId, table.edgeId] })],
);

/**
 * What makes a piece of equipment a network device: a 1:1 extension of the record, so its name,
 * notes, monitor links and planned addresses stay where the inventory already keeps them.
 * Addresses never identify a device.
 */
export const inventoryDevices = sqliteTable(
  'inventory_devices',
  {
    assetId: integer('asset_id')
      .primaryKey()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    /** `device` was registered in Network and stays out of agent reads; `equipment` existed before. */
    origin: text('origin', { enum: ['device', 'equipment'] }).notNull(),
    icon: text('icon').notNull().default(''),
    /** JSON array of normalized tags. */
    tags: text('tags').notNull().default('[]'),
    linkType: text('link_type', { enum: ['unknown', 'wired', 'wifi', 'virtual'] })
      .notNull()
      .default('unknown'),
    /** JSON array of hardware addresses a person typed. */
    macs: text('macs').notNull().default('[]'),
    /**
     * What a person said the thing is, for its drawing. Null leaves it to the record's category.
     * Not checked here: a check would rebuild the table, and reads drop what they do not know.
     */
    deviceType: text('device_type'),
    /** The equipment a person confirmed this device runs on. */
    hostId: integer('host_id').references(() => inventoryAssets.id, { onDelete: 'set null' }),
    /** Since when it has run there. Null before dates were kept, when only `updatedAt` bounds it. */
    hostSince: integer('host_since'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('inventory_devices_host_idx').on(table.hostId),
    check('inventory_devices_origin', sql`${table.origin} IN ('device','equipment')`),
    check(
      'inventory_devices_link_type',
      sql`${table.linkType} IN ('unknown','wired','wifi','virtual')`,
    ),
    check(
      'inventory_devices_host',
      sql`${table.hostId} IS NULL OR ${table.hostId} <> ${table.assetId}`,
    ),
  ],
);

/** A person's consent to collect individual devices from one connection; off without a row. */
export const inventoryDeviceSources = sqliteTable('inventory_device_sources', {
  connectionId: integer('connection_id')
    .primaryKey()
    .references(() => integrationInstances.id, { onDelete: 'cascade' }),
  individual: integer('individual', { mode: 'boolean' }).notNull().default(false),
  /** Raised when the connection changes, so earlier identities are not carried over. */
  generation: integer('generation').notNull().default(1),
  consentedAt: integer('consented_at'),
  /**
   * How the last collection went: times, coverage, access points and counts, never a client.
   * JSON validated on read; cleared with consent, erasure and a change of the connection.
   */
  collection: text('collection'),
});

/**
 * What a source said about one of its items, over an interval. A person links a sighting to a
 * record; only the source's own id carries that link forward, never an address, name or MAC.
 */
export const inventoryDeviceSightings = sqliteTable(
  'inventory_device_sightings',
  {
    id: id(),
    connectionId: integer('connection_id')
      .notNull()
      .references(() => integrationInstances.id, { onDelete: 'cascade' }),
    generation: integer('generation').notNull(),
    externalId: text('external_id').notNull(),
    assetId: integer('asset_id').references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    /** The address plan context an address belongs to; the same address elsewhere is unrelated. */
    networkId: integer('network_id').references(() => inventoryNetworks.id, {
      onDelete: 'set null',
    }),
    address: text('address'),
    addressKey: text('address_key'),
    mac: text('mac'),
    hostname: text('hostname'),
    linkType: text('link_type', { enum: ['unknown', 'wired', 'wifi', 'virtual'] })
      .notNull()
      .default('unknown'),
    /** Whether the source saw it connected; a lease or a reservation says nothing about that. */
    presence: integer('presence', { mode: 'boolean' }).notNull(),
    /** The source's own key and name of the access point a wireless client was on. */
    accessPointKey: text('access_point_key'),
    accessPointName: text('access_point_name'),
    band: text('band', { enum: ['2.4', '5', '6'] }),
    /** The latest signal of the interval; it moves on every reading and ends nothing. */
    signalDbm: integer('signal_dbm'),
    signalPercent: integer('signal_percent'),
    firstSeenAt: integer('first_seen_at').notNull(),
    lastSeenAt: integer('last_seen_at').notNull(),
    validUntil: integer('valid_until').notNull(),
    endedAt: integer('ended_at'),
    /** When a person unlinked it: it waits a full retention from then, however old the reading. */
    unlinkedAt: integer('unlinked_at'),
  },
  (table) => [
    uniqueIndex('inventory_device_sightings_identity_idx')
      .on(table.connectionId, table.externalId)
      .where(sql`${table.endedAt} IS NULL`),
    index('inventory_device_sightings_asset_idx').on(table.assetId),
    index('inventory_device_sightings_connection_idx').on(table.connectionId),
    index('inventory_device_sightings_expiry_idx').on(table.endedAt, table.lastSeenAt),
  ],
);

/**
 * A topology link a person recorded, over an interval: ending one keeps what was true until then.
 * Exactly one target is set; `internet` says the internet enters at the record. Links the inventory already holds (a device's host, a planned
 * address, a service dependency, a monitor link) are not repeated here.
 */
export const inventoryTopologyLinks = sqliteTable(
  'inventory_topology_links',
  {
    id: id(),
    assetId: integer('asset_id')
      .notNull()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    peerAssetId: integer('peer_asset_id').references(() => inventoryAssets.id, {
      onDelete: 'cascade',
    }),
    subnetId: integer('subnet_id').references(() => inventorySubnets.id, { onDelete: 'cascade' }),
    vlanId: integer('vlan_id').references(() => inventoryVlans.id, { onDelete: 'cascade' }),
    /** With `accessPointKey`: the record is this access point of this connection. */
    connectionId: integer('connection_id').references(() => integrationInstances.id, {
      onDelete: 'cascade',
    }),
    accessPointKey: text('access_point_key'),
    internet: integer('internet', { mode: 'boolean' }).notNull().default(false),
    /** How two records are joined; null for the other targets. */
    medium: text('medium', { enum: ['cable', 'wireless', 'virtual', 'other'] }),
    label: text('label').notNull().default(''),
    createdAt: integer('created_at').notNull(),
    endedAt: integer('ended_at'),
  },
  (table) => [
    uniqueIndex('inventory_topology_links_peer_idx')
      .on(table.assetId, table.peerAssetId)
      .where(sql`${table.endedAt} IS NULL`),
    uniqueIndex('inventory_topology_links_subnet_idx')
      .on(table.assetId, table.subnetId)
      .where(sql`${table.endedAt} IS NULL`),
    uniqueIndex('inventory_topology_links_vlan_idx')
      .on(table.assetId, table.vlanId)
      .where(sql`${table.endedAt} IS NULL`),
    uniqueIndex('inventory_topology_links_access_point_idx')
      .on(table.connectionId, table.accessPointKey)
      .where(sql`${table.endedAt} IS NULL`),
    uniqueIndex('inventory_topology_links_internet_idx')
      .on(table.assetId)
      .where(sql`${table.internet} = 1 AND ${table.endedAt} IS NULL`),
    index('inventory_topology_links_asset_idx').on(table.assetId),
    index('inventory_topology_links_peer_asset_idx').on(table.peerAssetId),
    check(
      'inventory_topology_links_target',
      sql`(${table.peerAssetId} IS NOT NULL) + (${table.subnetId} IS NOT NULL) + (${table.vlanId} IS NOT NULL) + (${table.accessPointKey} IS NOT NULL) + ${table.internet} = 1`,
    ),
    check(
      'inventory_topology_links_access_point',
      sql`(${table.accessPointKey} IS NULL) = (${table.connectionId} IS NULL)`,
    ),
    check(
      'inventory_topology_links_medium',
      sql`(${table.medium} IS NULL) = (${table.peerAssetId} IS NULL) AND (${table.medium} IS NULL OR ${table.medium} IN ('cable','wireless','virtual','other'))`,
    ),
    check(
      'inventory_topology_links_self',
      sql`${table.peerAssetId} IS NULL OR ${table.peerAssetId} <> ${table.assetId}`,
    ),
    check(
      'inventory_topology_links_order',
      sql`${table.endedAt} IS NULL OR ${table.endedAt} >= ${table.createdAt}`,
    ),
  ],
);
