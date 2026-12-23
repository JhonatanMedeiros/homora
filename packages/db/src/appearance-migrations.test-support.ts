/**
 * The appearance and later migrations, for upgrade tests that rebuild an older schema by undoing
 * the newer ones: the tables to drop and how many rows of the migration journal go with them.
 */
export const LATER_MIGRATIONS = 3;
export const UNDO_LATER = `
  DROP TABLE device_review_tokens;
  DROP INDEX monitors_public_slug_unique;
  ALTER TABLE monitors DROP COLUMN public_slug;
  DROP TABLE page_appearances;
  DROP TABLE themes;
  DROP TABLE appearance_assets;
`;
