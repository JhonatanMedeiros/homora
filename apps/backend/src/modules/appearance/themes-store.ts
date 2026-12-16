import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { syncDatabase, themes } from '@homora/db';
import { parseThemeSettings, type Theme } from '@homora/shared';

const byId = (id: string) => eq(themes.id, id);

/** The themes of this installation. Stored settings are validated again on every read. */
export function createThemeStore(sqlite: DatabaseSync, now = Date.now) {
  const db = syncDatabase(sqlite);
  return {
    list(): Theme[] {
      return db
        .select({ id: themes.id, name: themes.name, settings: themes.settings })
        .from(themes)
        .orderBy(asc(themes.createdAt), asc(themes.id))
        .all()
        .flatMap(({ id, name, settings }) => {
          try {
            const parsed = parseThemeSettings(JSON.parse(settings));
            // A damaged row is skipped instead of breaking every screen.
            return parsed ? [{ id, name, settings: parsed }] : [];
          } catch {
            return [];
          }
        });
    },
    css: (id: string) => db.select({ css: themes.css }).from(themes).where(byId(id)).get()?.css,
    idsWithCss: () =>
      db
        .select({ id: themes.id, css: themes.css })
        .from(themes)
        .all()
        .filter((row) => row.css !== '')
        .map((row) => row.id),
    insert({ id, name, settings }: Theme, css: string) {
      const at = now();
      db.insert(themes)
        .values({
          id,
          name,
          settings: JSON.stringify(settings),
          css,
          createdAt: at,
          updatedAt: at,
        })
        .run();
    },
    /** The stylesheet stays with the theme. */
    update({ id, name, settings }: Theme) {
      db.update(themes)
        .set({ name, settings: JSON.stringify(settings), updatedAt: now() })
        .where(byId(id))
        .run();
    },
    remove(id: string) {
      db.delete(themes).where(byId(id)).run();
    },
  };
}

export type ThemeStore = ReturnType<typeof createThemeStore>;
