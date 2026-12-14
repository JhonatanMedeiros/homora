import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { pageAppearances, pages, syncDatabase } from '@homora/db';
import {
  isInherited,
  parsePageOverrides,
  parseWallpaperPlan,
  type PageAppearance,
} from '@homora/shared';

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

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
        .flatMap(({ pageId, themeId, overrides, plan }) => {
          // A damaged row leaves its page following the installation.
          const parsed = parsePageOverrides(json(overrides));
          if (!parsed) return [];
          const schedule = plan === null ? null : parseWallpaperPlan(json(plan));
          return [{ pageId, themeId, overrides: parsed, ...(schedule ? { plan: schedule } : {}) }];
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
      const stored = {
        themeId,
        overrides: JSON.stringify(page.overrides),
        plan: page.plan ? JSON.stringify(page.plan) : null,
      };
      db.insert(pageAppearances)
        .values({ pageId, ...stored })
        .onConflictDoUpdate({ target: pageAppearances.pageId, set: stored })
        .run();
    },
  };
}
