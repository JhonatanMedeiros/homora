/**
 * What an agent may propose: create or update the basic fields of a record, or link a monitor it
 * can already see. Nothing is written until a person approves; there is no deletion, bulk change
 * or infrastructure operation.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { assetInputSchema, inventoryUid, requiredName, shortText } from '@homora/contracts';
import { inventoryAssets, inventoryCategories, monitors, syncDatabase } from '@homora/db';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { agentScopes, agentVisible, monitorScope } from './agent-access.js';
import { insertAsset, reviseAsset } from './assets/index.js';
import { InventoryError } from './errors.js';
import { linkMonitor } from './monitor-links.js';

const lifecycle = z.enum(['planned', 'active', 'repair']);
const fields = {
  name: requiredName,
  categoryUid: inventoryUid,
  manufacturer: shortText,
  model: shortText,
  lifecycle,
};

export const inventoryChangeSchema = z.discriminatedUnion('op', [
  z.strictObject({
    op: z.literal('create'),
    record: z.strictObject({
      ...fields,
      manufacturer: shortText.default(''),
      model: shortText.default(''),
      lifecycle: lifecycle.default('active'),
    }),
  }),
  z.strictObject({
    op: z.literal('update'),
    assetUid: inventoryUid,
    record: z
      .strictObject(fields)
      .partial()
      .refine((record) => Object.keys(record).length > 0, 'nothing to change'),
  }),
  z.strictObject({
    op: z.literal('link-monitor'),
    assetUid: inventoryUid,
    monitorId: z.number().int().safe().positive(),
    primary: z.boolean(),
  }),
]);
export type InventoryChange = z.output<typeof inventoryChangeSchema>;

/** A proposal is worth only the authorization its author still has when a person approves it. */
function requireAuthorization(db: DatabaseSync, authorId: string, change: InventoryChange) {
  const held = agentScopes(db, authorId);
  const needed = ['inventory:propose'];
  if (change.op !== 'create') needed.push('inventory:read');
  if (change.op === 'link-monitor')
    needed.push(monitorScope(db, change.monitorId) ?? 'services:read');
  if (!needed.every((scope) => held.has(scope))) throw new Error('Scope denied');
}

function apply(db: DatabaseSync, change: InventoryChange) {
  if (change.op === 'create') return insertAsset(db, assetInputSchema.parse(change.record)).id;
  // A record agents cannot read is answered like one that does not exist.
  const hidden = !syncDatabase(db)
    .select({ id: inventoryAssets.id })
    .from(inventoryAssets)
    .where(and(eq(inventoryAssets.uid, change.assetUid), agentVisible(db)))
    .get();
  if (hidden) throw new InventoryError('inventory-not-found');
  if (change.op === 'update') return reviseAsset(db, change.assetUid, change.record);
  if (!monitorScope(db, change.monitorId)) throw new InventoryError('inventory-not-found');
  return linkMonitor(db, change.assetUid, change);
}

export const inventoryProposal = defineProposalHandler({
  kind: 'inventory',
  change: inventoryChangeSchema,
  independent: () => true,
  bumpsVersion: false,
  apply(db, change, authorId) {
    // `pending` is the validation of a proposal being made, which is rolled back.
    if (authorId !== 'pending') requireAuthorization(db, authorId, change);
    return apply(db, change);
  },
});

const assetByUid = (db: DatabaseSync, uid: string) =>
  syncDatabase(db).select().from(inventoryAssets).where(eq(inventoryAssets.uid, uid)).get();

/** What a waiting proposal depends on: only the record it changes. */
export function inventoryBaseState(db: DatabaseSync, change: InventoryChange) {
  if (change.op === 'create') return 'create';
  return assetByUid(db, change.assetUid)?.version ?? null;
}

const categoryName = (db: DatabaseSync, where: { id: number } | { uid: string }) =>
  syncDatabase(db)
    .select({ name: inventoryCategories.name, key: inventoryCategories.key })
    .from(inventoryCategories)
    .where(
      'id' in where ? eq(inventoryCategories.id, where.id) : eq(inventoryCategories.uid, where.uid),
    )
    .get() ?? null;

/** What the reviewer compares the proposal with, limited to what agents may read. */
export function inventoryBefore(db: DatabaseSync, change: InventoryChange) {
  const row = change.op === 'create' ? undefined : assetByUid(db, change.assetUid);
  const categoryUid = change.op === 'link-monitor' ? undefined : change.record.categoryUid;
  const monitorName =
    change.op === 'link-monitor'
      ? (syncDatabase(db)
          .select({ name: monitors.name })
          .from(monitors)
          .where(eq(monitors.id, change.monitorId))
          .get()?.name ?? null)
      : null;
  return {
    record: row
      ? {
          name: row.name,
          category: categoryName(db, { id: row.categoryId }),
          manufacturer: row.manufacturer,
          model: row.model,
          lifecycle: row.lifecycle,
        }
      : null,
    proposedCategory: categoryUid ? categoryName(db, { uid: categoryUid }) : null,
    monitorName,
  };
}
