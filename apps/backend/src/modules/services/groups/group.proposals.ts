import { z } from 'zod';
import { asc, eq } from 'drizzle-orm';
import { serviceGroups, syncDatabase } from '@homora/db';
import { MAX_GROUP_COLUMNS } from '@homora/shared';
import { defineProposalHandler } from '../../../core/proposals-engine.js';
import { renumberGroups } from './group-order.js';
import { exactMembers } from '../services.proposals.js';

const id = z.number().int().safe().positive();
const name = z.string().trim().min(1).max(40);

export const groupChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), name }).strict(),
  z.object({ op: z.literal('rename'), id, name }).strict(),
  z.object({ op: z.literal('delete'), id }).strict(),
  z.object({ op: z.literal('reorder'), names: z.array(name).max(200) }).strict(),
  z
    .object({
      op: z.literal('set-columns'),
      id,
      columns: z.number().int().min(1).max(MAX_GROUP_COLUMNS).nullable(),
    })
    .strict(),
]);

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
    if (change.op === 'set-columns')
      db.prepare('UPDATE service_groups SET columns=? WHERE id=?').run(change.columns, change.id);
    else if (change.op === 'delete') {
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
