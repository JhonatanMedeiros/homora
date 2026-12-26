/**
 * The appearance and later migrations, for upgrade tests that rebuild an older schema by undoing
 * the newer ones: the tables to drop and how many rows of the migration journal go with them.
 */
export const LATER_MIGRATIONS = 13;
/** The floor plan of the house, children first. */
export const UNDO_HOUSE = `
  DROP TABLE inventory_house_walls;
  DROP TABLE inventory_house_rooms;
  DROP TABLE inventory_house_access_points;
  DROP TABLE inventory_house_floors;
  DROP TABLE inventory_house;
`;
/** The stated type of a device and everything added after it. */
export const UNDO_DEVICE_TYPE = `${UNDO_HOUSE}
  ALTER TABLE inventory_devices DROP COLUMN device_type;
`;
/** The dates of links and hosting. */
export const UNDO_LINK_DATES = `${UNDO_DEVICE_TYPE}
  ALTER TABLE inventory_devices DROP COLUMN host_since;
  ALTER TABLE inventory_monitor_links DROP COLUMN linked_at;
  ALTER TABLE inventory_monitor_links DROP COLUMN primary_since;
`;
/** The manual topology links and everything added after them. */
export const UNDO_TOPOLOGY = `${UNDO_LINK_DATES} DROP TABLE inventory_topology_links;`;
/** The network change tables and everything added after them. */
export const UNDO_EVENTS = `
  ${UNDO_TOPOLOGY}
  DROP TABLE network_events;
  DROP TABLE network_event_states;
  DROP TABLE network_source_periods;
`;
/** The traffic history tables and everything added after them. */
export const UNDO_TRAFFIC = `
  ${UNDO_EVENTS}
  DROP TABLE network_client_counters;
  DROP TABLE network_client_traffic;
  DROP TABLE network_traffic_buckets;
  DROP TABLE network_traffic_sources;
`;
/** The network device and traffic tables, which hang from the inventory and are dropped before it. */
export const UNDO_DEVICES = `
  ${UNDO_TRAFFIC}
  DROP TABLE inventory_device_sightings;
  DROP TABLE inventory_device_sources;
  DROP TABLE inventory_devices;
`;
export const UNDO_LATER = `
  ${UNDO_DEVICES}
  DROP TABLE device_review_tokens;
  DROP INDEX monitors_public_slug_unique;
  ALTER TABLE monitors DROP COLUMN public_slug;
  DROP TABLE page_appearances;
  DROP TABLE themes;
  DROP TABLE appearance_assets;
`;
