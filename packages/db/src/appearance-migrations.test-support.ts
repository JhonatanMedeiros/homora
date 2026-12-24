/**
 * The appearance and later migrations, for upgrade tests that rebuild an older schema by undoing
 * the newer ones: the tables to drop and how many rows of the migration journal go with them.
 */
export const LATER_MIGRATIONS = 5;
/** The network device tables, which hang from the inventory and are dropped before it. */
export const UNDO_DEVICES = `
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
