import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { pageAppearances, pages, syncDatabase } from '@homora/db';
import { isInherited, parsePageOverrides, type PageAppearance } from '@homora/shared';

/** What pages change about the look. Deleting a page removes its row with it. */
export function createPageAppearanceStore(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  return {
    list(): PageAppearance[] {
      return db
        .select()
        .from(pageAppearances)
        .orderBy(asc(pageAppearances.pageId))
        .all()
        .flatMap(({ pageId, themeId, overrides }) => {
          try {
            const parsed = parsePageOverrides(JSON.parse(overrides));
            // A damaged row leaves its page following the installation.
            return parsed ? [{ pageId, themeId, overrides: parsed }] : [];
          } catch {
            return [];
          }
        });
    },
    pageExists: (pageId: number) =>
      db.select({ id: pages.id }).from(pages).where(eq(pages.id, pageId)).get() !== undefined,
    write(page: PageAppearance) {
      const { pageId, themeId } = page;
      if (isInherited(page)) {
        db.delete(pageAppearances).where(eq(pageAppearances.pageId, pageId)).run();
        return;
      }
      const overrides = JSON.stringify(page.overrides);
      db.insert(pageAppearances)
        .values({ pageId, themeId, overrides })
        .onConflictDoUpdate({ target: pageAppearances.pageId, set: { themeId, overrides } })
        .run();
    },
  };
}
