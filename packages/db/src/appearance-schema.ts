import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Pictures a person uploaded. The bytes are in `<database>.assets/<id>.webp`; the row holds what
 * the server measured.
 */
export const appearanceAssets = sqliteTable('appearance_assets', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  label: text('label').notNull().default(''),
  sha256: text('sha256').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  bytes: integer('bytes').notNull(),
  originalBytes: integer('original_bytes').notNull(),
  average: text('average').notNull(),
  /** Uploaded but not yet used by anything saved; removed when abandoned. */
  staged: integer('staged', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
});
