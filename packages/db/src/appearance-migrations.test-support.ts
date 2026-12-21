/**
 * The appearance migrations, for the upgrade tests that rebuild an older schema by undoing the
 * newer ones: the tables to drop and how many rows of the migration journal go with them.
 */
export const APPEARANCE_MIGRATIONS = 2;
export const UNDO_APPEARANCE = `
  DROP INDEX monitors_public_slug_unique;
  ALTER TABLE monitors DROP COLUMN public_slug;
  DROP TABLE page_appearances;
  DROP TABLE themes;
  DROP TABLE appearance_assets;
`;
