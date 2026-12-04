import { z } from 'zod';
import { hasInventoryDomain, isNodeName, isVmid, RESOURCE_ID_PATTERN } from '@homora/integrations';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { renumberGroups } from './group-order.js';
import { asc, eq } from 'drizzle-orm';
import { serviceGroups, services, syncDatabase } from '@homora/db';
import { createServiceStore } from './service-store.js';
import { createResourceLinks } from './resource-links.js';
import { createServiceAttention } from './service-attention.js';
import { normalizeTags } from './service-tags.js';

const id = z.number().int().safe().positive();
const name = z.string().trim().min(1).max(40);

export const serviceTagsChangeSchema = z
  .object({ serviceId: id, tags: z.array(z.string().max(80)).max(12) })
  .strict();

export const acknowledgementChangeSchema = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('ack'),
      serviceId: id,
      incidentId: id.nullable().optional(),
      muteMinutes: z.number().int().min(1).max(10080).optional(),
    })
    .strict(),
  z.object({ op: z.literal('clear'), serviceId: id }).strict(),
]);

const safeResourceUrl = z
  .string()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      );
    } catch {
      // Schema refinement: an unparseable URL is simply invalid input.
      return false;
    }
  });

export const resourceLinkChangeSchema = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('link'),
      serviceId: id,
      integrationId: id,
      resourceUuid: z.string().regex(RESOURCE_ID_PATTERN),
      resourceType: z.enum(['application', 'service']),
      name: z.string().trim().min(1).max(200),
      url: safeResourceUrl.nullable(),
    })
    .strict(),
  z.object({ op: z.literal('unlink'), serviceId: id }).strict(),
]);

export const pinChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('pin'), serviceId: id }).strict(),
  z.object({ op: z.literal('unpin'), serviceId: id }).strict(),
  z.object({ op: z.literal('reorder'), ids: z.array(id).max(1000) }).strict(),
]);

export const groupChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), name }).strict(),
  z.object({ op: z.literal('rename'), id, name }).strict(),
  z.object({ op: z.literal('delete'), id }).strict(),
  z.object({ op: z.literal('reorder'), names: z.array(name).max(200) }).strict(),
]);

export const cardOrderSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('reorder'), category: name, ids: z.array(id).max(1000) }).strict(),
  z
    .object({
      op: z.literal('move'),
      id,
      targetCategory: name,
      sourceIds: z.array(id).max(1000),
      targetIds: z.array(id).max(1000),
    })
    .strict(),
]);

/**
 * Links a card to an infrastructure guest. The strength and evidence are computed by the server when the
 * proposal is created (an agent cannot supply them) and shown to the reviewer next to the diff.
 */
export const hostLinkChangeSchema = z
  .object({
    op: z.literal('link'),
    serviceId: id,
    host: z
      .object({
        connectionId: id,
        node: z.string().refine(isNodeName),
        vmid: z.number().int().safe().refine(isVmid),
        type: z.enum(['qemu', 'lxc']),
      })
      .strict(),
    strength: z.enum(['strong', 'medium']),
    evidence: z.array(z.string().max(200)).min(1).max(5),
  })
  .strict();

function exactMembers(current: (string | number)[], requested: (string | number)[]) {
  return (
    current.length === requested.length &&
    new Set(requested).size === current.length &&
    requested.every((value) => current.includes(value))
  );
}

export const tagProposal = defineProposalHandler({
  kind: 'tag',
  change: serviceTagsChangeSchema,
  independent: () => true,
  apply(db, change) {
    if (!db.prepare('SELECT id FROM services WHERE id=?').get(change.serviceId))
      throw new Error('Service not found');
    db.prepare('DELETE FROM service_tags WHERE service_id=?').run(change.serviceId);
    const insert = db.prepare('INSERT INTO service_tags(service_id,tag) VALUES(?,?)');
    for (const tag of normalizeTags(change.tags)) insert.run(change.serviceId, tag);
    return change.serviceId;
  },
});

export const acknowledgementProposal = defineProposalHandler({
  kind: 'acknowledgement',
  change: acknowledgementChangeSchema,
  independent: () => true,
  apply(db, change) {
    const attention = createServiceAttention(db);
    if (change.op === 'ack') {
      if (
        change.incidentId != null &&
        !db
          .prepare('SELECT id FROM service_incidents WHERE id=? AND service_id=?')
          .get(change.incidentId, change.serviceId)
      )
        throw new Error('Incident not found');
      if (!attention.acknowledge(change.serviceId, change.incidentId ?? null, change.muteMinutes))
        throw new Error('Monitor not found');
    } else if (!attention.clear(change.serviceId)) throw new Error('Monitor not found');
    return change.serviceId;
  },
});

export const linkProposal = defineProposalHandler({
  kind: 'link',
  change: resourceLinkChangeSchema,
  independent: () => true,
  apply(db, change) {
    const links = createResourceLinks(db);
    if (change.op === 'link') links.set(change.serviceId, change);
    else if (!links.remove(change.serviceId)) throw new Error('Resource link not found');
    return change.serviceId;
  },
});

export const pinProposal = defineProposalHandler({
  kind: 'pin',
  change: pinChangeSchema,
  independent: (change) => change.op !== 'reorder',
  apply(db, change) {
    const attention = createServiceAttention(db);
    if (change.op === 'reorder') {
      attention.setPinnedOrder(change.ids);
      return;
    }
    if (!attention.setPinned(change.serviceId, change.op === 'pin'))
      throw new Error('Service not found');
    return change.serviceId;
  },
});

export const groupProposal = defineProposalHandler({
  kind: 'group',
  change: groupChangeSchema,
  apply(db, change) {
    if (change.op === 'create') {
      db.prepare(
        'INSERT INTO service_groups(name,position,page_id) VALUES(?,(SELECT COALESCE(MAX(position),-1)+1 FROM service_groups),(SELECT id FROM pages ORDER BY position,id LIMIT 1))',
      ).run(change.name);
      return;
    }
    if (change.op === 'reorder') {
      const rows = syncDatabase(db)
        .select({ name: serviceGroups.name })
        .from(serviceGroups)
        .orderBy(asc(serviceGroups.position), asc(serviceGroups.name))
        .all();
      if (
        !exactMembers(
          rows.map((row) => row.name),
          change.names,
        )
      )
        throw new Error('Invalid order');
      const update = db.prepare('UPDATE service_groups SET position=? WHERE name=?');
      change.names.forEach((item, index) => update.run(index, item));
      return;
    }
    const row = syncDatabase(db)
      .select({ name: serviceGroups.name })
      .from(serviceGroups)
      .where(eq(serviceGroups.id, change.id))
      .get();
    if (!row) throw new Error('Group not found');
    if (change.op === 'delete') {
      if (db.prepare('SELECT id FROM services WHERE category=? LIMIT 1').get(row.name))
        throw new Error('Group not empty');
      db.prepare('DELETE FROM service_groups WHERE id=?').run(change.id);
      renumberGroups(db);
    } else {
      db.prepare('UPDATE service_groups SET name=? WHERE id=?').run(change.name, change.id);
      db.prepare('UPDATE services SET category=? WHERE category=?').run(change.name, row.name);
    }
  },
});

export const cardOrderProposal = defineProposalHandler({
  kind: 'card-order',
  change: cardOrderSchema,
  apply(db, change) {
    const update = db.prepare('UPDATE services SET position=? WHERE id=?');
    if (change.op === 'reorder') {
      const rows = createServiceStore(db)
        .list()
        .filter((card) => card.category === change.category);
      if (
        !exactMembers(
          rows.map((row) => row.id),
          change.ids,
        )
      )
        throw new Error('Invalid order');
      change.ids.forEach((item, index) => update.run(index, item));
      return;
    }
    const orm = syncDatabase(db);
    const service = orm
      .select({ category: services.category })
      .from(services)
      .where(eq(services.id, change.id))
      .get();
    const idsIn = (category: string) =>
      orm.select({ id: services.id }).from(services).where(eq(services.category, category)).all();
    if (
      !service ||
      service.category === change.targetCategory ||
      !db.prepare('SELECT id FROM service_groups WHERE name=?').get(change.targetCategory)
    )
      throw new Error('Invalid move');
    const source = idsIn(service.category);
    const target = idsIn(change.targetCategory);
    if (
      !exactMembers(
        source.map((row) => row.id).filter((item) => item !== change.id),
        change.sourceIds,
      ) ||
      !exactMembers([...target.map((row) => row.id), change.id], change.targetIds)
    )
      throw new Error('Invalid order');
    db.prepare('UPDATE services SET category=? WHERE id=?').run(change.targetCategory, change.id);
    change.sourceIds.forEach((item, index) => update.run(index, item));
    change.targetIds.forEach((item, index) => update.run(index, item));
  },
});

export const hostLinkProposal = defineProposalHandler({
  kind: 'host-link',
  change: hostLinkChangeSchema,
  apply(db, change) {
    if (!db.prepare('SELECT id FROM services WHERE id=?').get(change.serviceId))
      throw new Error('Service not found');
    const type = createServiceStore(db).connectionType(change.host.connectionId);
    if (!type || !hasInventoryDomain(type, 'hosts')) throw new Error('Connection not found');
    db.prepare(
      'UPDATE services SET host_connection_id=?,host_node=?,host_vmid=?,host_type=? WHERE id=?',
    ).run(
      change.host.connectionId,
      change.host.node,
      change.host.vmid,
      change.host.type,
      change.serviceId,
    );
  },
});
