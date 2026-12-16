import type { DatabaseSync } from 'node:sqlite';
import { asc, eq, max, sql } from 'drizzle-orm';
import { pages, serviceGroups, services, syncDatabase } from '@homora/db';
import { renumberGroups } from './groups/index.js';
import { MAX_GROUP_COLUMNS } from './groups/index.js';

type Transaction = <T>(work: () => T) => T;

const groupColumns = {
  id: serviceGroups.id,
  name: serviceGroups.name,
  position: serviceGroups.position,
  columns: serviceGroups.columns,
  pageId: serviceGroups.pageId,
};

/** Owns group persistence, page assignment, ordering, and their configuration side effects. */
export function createServiceGroupConfiguration(
  sqlite: DatabaseSync,
  { transaction, bumpVersion }: { transaction: Transaction; bumpVersion: () => unknown },
) {
  const db = syncDatabase(sqlite);
  const firstPage = db
    .select({ id: pages.id })
    .from(pages)
    .orderBy(asc(pages.position), asc(pages.id))
    .limit(1);
  // A group with no page (never expected after the migration) counts as being on the first page.
  const pageOrFirst = sql<number | null>`COALESCE(${serviceGroups.pageId}, (${firstPage}))`;
  const selectGroups = () =>
    db
      .select({ ...groupColumns, pageId: pageOrFirst })
      .from(serviceGroups)
      .orderBy(asc(serviceGroups.position), asc(serviceGroups.name))
      .all();
  const firstPageId = () => {
    const page = firstPage.get();
    if (!page) throw new Error('There is no page.');
    return page.id;
  };
  const findGroup = (id: number) =>
    db.select(groupColumns).from(serviceGroups).where(eq(serviceGroups.id, id)).get();
  /** A group this transaction just wrote. */
  const savedGroup = (id: number) => {
    const group = findGroup(id);
    if (!group) throw new Error('A saved group could not be read back.');
    return group;
  };
  const nextPosition = () =>
    (db
      .select({ position: max(serviceGroups.position) })
      .from(serviceGroups)
      .get()?.position ?? -1) + 1;
  /** Creates the group when it is new, on `pageId` (the first page by default). */
  const ensureGroup = (name: string, columns: number | null = null, pageId?: number) => {
    const exists = db
      .select({ id: serviceGroups.id })
      .from(serviceGroups)
      .where(eq(serviceGroups.name, name))
      .get();
    if (exists) return;
    db.insert(serviceGroups)
      .values({ name, position: nextPosition(), columns, pageId: pageId ?? firstPageId() })
      .run();
  };
  const pageIdByName = (name: string) =>
    db
      .select({ id: pages.id })
      .from(pages)
      .where(sql`${pages.name} = ${name} COLLATE NOCASE`)
      .get()?.id;
  /** Page a group is on, by group name; `undefined` when there is no such group. */
  const pageOfGroup = (name: string) =>
    db.select({ id: pageOrFirst }).from(serviceGroups).where(eq(serviceGroups.name, name)).get()
      ?.id ?? undefined;
  /** New groups can choose a page; existing groups remain on their current page. */
  function pageForNewService(category: string, page?: string): number | undefined {
    const wanted = page === undefined ? undefined : pageIdByName(page);
    if (page !== undefined && wanted === undefined) throw new Error('Page not found');
    const current = pageOfGroup(category);
    if (current !== undefined && wanted !== undefined && current !== wanted)
      throw new Error('Group is on another page');
    return wanted;
  }

  return {
    selectGroups,
    firstPageId,
    ensureGroup,
    pageIdByName,
    pageOfGroup,
    pageForNewService,
    createGroup(name: string, pageId?: number) {
      return transaction(() => {
        const [created] = db
          .insert(serviceGroups)
          .values({ name, position: nextPosition(), pageId: pageId ?? firstPageId() })
          .returning(groupColumns)
          .all();
        if (!created) throw new Error('A saved group could not be read back.');
        return created;
      });
    },
    setGroupColumns(id: number, columns: number | null) {
      if (
        columns !== null &&
        !(Number.isInteger(columns) && columns >= 1 && columns <= MAX_GROUP_COLUMNS)
      )
        throw new RangeError('columns');
      return transaction(() => {
        const result = db
          .update(serviceGroups)
          .set({ columns })
          .where(eq(serviceGroups.id, id))
          .run();
        if (!result.changes) return null;
        return savedGroup(id);
      });
    },
    renameGroup(id: number, name: string) {
      return transaction(() => {
        const current = findGroup(id);
        if (!current) return null;
        db.update(serviceGroups).set({ name }).where(eq(serviceGroups.id, id)).run();
        const changed = db
          .update(services)
          .set({ category: name })
          .where(eq(services.category, current.name))
          .run();
        if (changed.changes) bumpVersion();
        return savedGroup(id);
      });
    },
    deleteGroup(id: number) {
      return transaction(() => {
        const current = findGroup(id);
        if (!current) return 'missing' as const;
        if (
          db
            .select({ id: services.id })
            .from(services)
            .where(eq(services.category, current.name))
            .get()
        )
          return 'not-empty' as const;
        db.delete(serviceGroups).where(eq(serviceGroups.id, id)).run();
        renumberGroups(sqlite);
        return 'deleted' as const;
      });
    },
    reorderGroups(names: string[]) {
      return transaction(() => {
        const current = selectGroups();
        if (
          names.length !== current.length ||
          new Set(names).size !== current.length ||
          names.some((name) => !current.some((group) => group.name === name))
        )
          return false;
        names.forEach((name, position) =>
          db.update(serviceGroups).set({ position }).where(eq(serviceGroups.name, name)).run(),
        );
        return true;
      });
    },
  };
}
