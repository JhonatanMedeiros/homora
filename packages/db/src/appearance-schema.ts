import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { pages } from './core-schema.js';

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
  /** Place in the library; pictures never arranged come after those that were. */
  position: integer('position'),
  createdAt: integer('created_at').notNull(),
});

/** Themes of this installation. The official ones are code, so they can never be changed. */
export const themes = sqliteTable(
  'themes',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    /** Canonical theme settings as JSON; validated again on every read. */
    settings: text('settings').notNull(),
    /** Stylesheet that came with an imported theme. Kept as text; it is never applied from here. */
    css: text('css').notNull().default(''),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [uniqueIndex('themes_name_nocase_idx').on(sql`${table.name} COLLATE NOCASE`)],
);

/** What a page changes about the look. A page without a row follows the installation. */
export const pageAppearances = sqliteTable('page_appearances', {
  pageId: integer('page_id')
    .primaryKey()
    .references(() => pages.id, { onDelete: 'cascade' }),
  themeId: text('theme_id'),
  /** Only the fields this page changes, as JSON; validated again on every read. */
  overrides: text('overrides').notNull().default('{}'),
  /** The wallpaper schedule of the page as JSON; validated again on every read. */
  plan: text('plan'),
});
