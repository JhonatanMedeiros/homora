import type { DatabaseSync } from 'node:sqlite';
import { and, asc, count, eq, sql } from 'drizzle-orm';
import { linkTypes, serviceLinks, syncDatabase } from '@homora/db';
import {
  isLinkColor,
  LINK_TYPES_MAX,
  normalizeLinkTypeName,
  SERVICE_LINKS_MAX,
  nameKey,
  validateServiceLinks,
  type LinkColor,
  type LinkType,
  type LinkTypeUsage,
  type ServiceLink,
  type ValidLinkInput,
} from '@homora/shared';

/** The extra addresses sent with a card are invalid, or point to a type that does not exist. */
export class ServiceLinkError extends Error {
  readonly code = 'invalid-links' as const;
  constructor() {
    super('Provide valid extra addresses.');
    this.name = 'ServiceLinkError';
  }
}

export type LinkTypeFailure =
  | 'invalid-link-type'
  | 'link-type-exists'
  | 'link-type-limit'
  | 'link-type-not-found';
type Result<T> = { ok: true; value: T } | { ok: false; code: LinkTypeFailure };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (code: LinkTypeFailure): Result<never> => ({ ok: false, code });

/**
 * Owns the extra addresses of services and the link types they use. Writes happen inside the
 * caller's transaction (`writeLinks`) so a card and its addresses are saved together; type
 * operations run their own.
 */
export function createServiceLinkConfiguration(
  sqlite: DatabaseSync,
  { transaction }: { transaction: <T>(work: () => T) => T },
) {
  const db = syncDatabase(sqlite);
  const linkQuery = () =>
    db
      .select({
        id: serviceLinks.id,
        serviceId: serviceLinks.serviceId,
        name: serviceLinks.name,
        url: serviceLinks.url,
        openTarget: serviceLinks.openTarget,
        typeId: serviceLinks.typeId,
        typeName: linkTypes.name,
        typeColor: linkTypes.color,
      })
      .from(serviceLinks)
      .leftJoin(linkTypes, eq(linkTypes.id, serviceLinks.typeId));
  type LinkRow = ReturnType<ReturnType<typeof linkQuery>['all']>[number];
  const toLink = (row: LinkRow): ServiceLink => ({
    id: row.id,
    url: row.url,
    name: row.name,
    openTarget:
      row.openTarget === 'new-tab' || row.openTarget === 'same-tab' ? row.openTarget : null,
    type:
      row.typeId !== null && row.typeName !== null && isLinkColor(row.typeColor)
        ? { id: row.typeId, name: row.typeName, color: row.typeColor }
        : null,
  });

  const findType = (id: number): LinkType | undefined => {
    const row = db
      .select({ id: linkTypes.id, name: linkTypes.name, color: linkTypes.color })
      .from(linkTypes)
      .where(eq(linkTypes.id, id))
      .get();
    return row && { ...row, color: isLinkColor(row.color) ? row.color : 'neutral' };
  };
  const typeCount = () => db.select({ n: count() }).from(linkTypes).get()?.n ?? 0;
  const validatedLinks = (input: unknown): ValidLinkInput[] => {
    const links = validateServiceLinks(input);
    if (!links) throw new ServiceLinkError();
    for (const link of links)
      if (link.typeId !== null && !findType(link.typeId)) throw new ServiceLinkError();
    return links;
  };
  /** Same Unicode key as pages: the index's NOCASE alone keeps "Área" and "área" apart. */
  const typeNamed = (name: string, exceptId?: number) =>
    db
      .select({ id: linkTypes.id, name: linkTypes.name })
      .from(linkTypes)
      .all()
      .find((type) => type.id !== exceptId && nameKey(type.name) === nameKey(name));
  const nameTaken = (name: string, exceptId?: number) => Boolean(typeNamed(name, exceptId));
  const insertType = (name: string, color: LinkColor): LinkType => {
    const created = sqlite
      .prepare(
        'INSERT INTO link_types(name,color,position) VALUES(?,?,(SELECT COALESCE(MAX(position),-1)+1 FROM link_types))',
      )
      .run(name, color);
    return { id: Number(created.lastInsertRowid), name, color };
  };

  return {
    /** Extra addresses of every service, in order. */
    selectLinks(): Map<number, ServiceLink[]> {
      const rows = linkQuery()
        .orderBy(asc(serviceLinks.serviceId), asc(serviceLinks.position), asc(serviceLinks.id))
        .all();
      const byService = new Map<number, ServiceLink[]>();
      for (const row of rows) {
        const list = byService.get(row.serviceId) ?? [];
        list.push(toLink(row));
        byService.set(row.serviceId, list);
      }
      return byService;
    },
    selectServiceLinks(serviceId: number): ServiceLink[] {
      return linkQuery()
        .where(eq(serviceLinks.serviceId, serviceId))
        .orderBy(asc(serviceLinks.position), asc(serviceLinks.id))
        .all()
        .map((row) => toLink(row));
    },
    /**
     * Replaces the addresses of a card. Call inside a transaction. Throws `ServiceLinkError` when
     * the list is invalid, too long or names a missing type; nothing is written then.
     */
    writeLinks(serviceId: number, raw: unknown) {
      const links = validatedLinks(raw);
      sqlite.prepare('DELETE FROM service_links WHERE service_id=?').run(serviceId);
      const insert = sqlite.prepare(
        'INSERT INTO service_links(service_id,type_id,name,url,open_target,position) VALUES(?,?,?,?,?,?)',
      );
      links.forEach((link, position) =>
        insert.run(serviceId, link.typeId, link.name, link.url, link.openTarget, position),
      );
    },
    /** Appends one address, keeping the others and their positions. Call inside a transaction. */
    createLink(serviceId: number, raw: unknown) {
      const [link] = validatedLinks([raw]);
      const currentCount =
        db
          .select({ n: count() })
          .from(serviceLinks)
          .where(eq(serviceLinks.serviceId, serviceId))
          .get()?.n ?? 0;
      if (currentCount >= SERVICE_LINKS_MAX) throw new ServiceLinkError();
      const next = db
        .select({
          position: sql<number>`COALESCE(MAX(${serviceLinks.position}), -1) + 1`,
        })
        .from(serviceLinks)
        .where(eq(serviceLinks.serviceId, serviceId))
        .get();
      db.insert(serviceLinks)
        .values({
          serviceId,
          typeId: link.typeId,
          name: link.name,
          url: link.url,
          openTarget: link.openTarget,
          position: Number(next?.position ?? 0),
        })
        .run();
    },
    /** Replaces one address in place (id and position stay). Call inside a transaction. */
    updateLink(serviceId: number, id: number, raw: unknown) {
      const current = db
        .select({ id: serviceLinks.id })
        .from(serviceLinks)
        .where(and(eq(serviceLinks.id, id), eq(serviceLinks.serviceId, serviceId)))
        .get();
      if (!current) throw new Error('Link not found');
      const [link] = validatedLinks([raw]);
      db.update(serviceLinks)
        .set({
          typeId: link.typeId,
          name: link.name,
          url: link.url,
          openTarget: link.openTarget,
        })
        .where(and(eq(serviceLinks.id, id), eq(serviceLinks.serviceId, serviceId)))
        .run();
    },
    /** Removes one address and closes the position gap. Call inside a transaction. */
    deleteLink(serviceId: number, id: number) {
      const removed = db
        .delete(serviceLinks)
        .where(and(eq(serviceLinks.id, id), eq(serviceLinks.serviceId, serviceId)))
        .run();
      if (!removed.changes) throw new Error('Link not found');
      const rows = db
        .select({ id: serviceLinks.id })
        .from(serviceLinks)
        .where(eq(serviceLinks.serviceId, serviceId))
        .orderBy(asc(serviceLinks.position), asc(serviceLinks.id))
        .all();
      rows.forEach((row, position) => {
        db.update(serviceLinks).set({ position }).where(eq(serviceLinks.id, row.id)).run();
      });
    },
    listTypes(): LinkTypeUsage[] {
      return db
        .select({
          id: linkTypes.id,
          name: linkTypes.name,
          color: linkTypes.color,
          uses: db.$count(serviceLinks, eq(serviceLinks.typeId, linkTypes.id)),
        })
        .from(linkTypes)
        .orderBy(asc(linkTypes.position), asc(linkTypes.id))
        .all()
        .map(({ id, name, color, uses }) => ({
          id,
          name,
          color: isLinkColor(color) ? color : 'neutral',
          uses,
        }));
    },
    /**
     * The id of the type called `rawName`, creating it with `color` when missing and there is room.
     * Used by imports, which reuse a local type (keeping its color) instead of overwriting it.
     * Call inside a transaction. `null` means the name is invalid or the limit was reached.
     */
    ensureType(rawName: unknown, color: unknown): number | null {
      const name = normalizeLinkTypeName(rawName);
      if (!name) return null;
      const existing = typeNamed(name);
      if (existing) return existing.id;
      if (typeCount() >= LINK_TYPES_MAX) return null;
      return insertType(name, isLinkColor(color) ? color : 'neutral').id;
    },
    createType(rawName: unknown, color: unknown): Result<LinkType> {
      const name = normalizeLinkTypeName(rawName);
      if (!name || !isLinkColor(color)) return fail('invalid-link-type');
      return transaction(() => {
        if (typeCount() >= LINK_TYPES_MAX) return fail('link-type-limit');
        if (nameTaken(name)) return fail('link-type-exists');
        return ok(insertType(name, color));
      });
    },
    updateType(id: number, patch: { name?: unknown; color?: unknown }): Result<LinkType> {
      const name = patch.name === undefined ? undefined : normalizeLinkTypeName(patch.name);
      if (name === null || (patch.color !== undefined && !isLinkColor(patch.color)))
        return fail('invalid-link-type');
      return transaction(() => {
        const current = findType(id);
        if (!current) return fail('link-type-not-found');
        const next = name ?? current.name;
        if (nameTaken(next, id)) return fail('link-type-exists');
        const color = isLinkColor(patch.color) ? patch.color : current.color;
        sqlite.prepare('UPDATE link_types SET name=?,color=? WHERE id=?').run(next, color, id);
        return ok({ id, name: next, color });
      });
    },
    /** Deleting a type keeps the addresses that used it; they just lose the type. */
    removeType(id: number): Result<{ uses: number }> {
      return transaction(() => {
        if (!findType(id)) return fail('link-type-not-found');
        const uses =
          db.select({ n: count() }).from(serviceLinks).where(eq(serviceLinks.typeId, id)).get()
            ?.n ?? 0;
        sqlite.prepare('DELETE FROM link_types WHERE id=?').run(id);
        return ok({ uses });
      });
    },
  };
}
export type ServiceLinkConfiguration = ReturnType<typeof createServiceLinkConfiguration>;
