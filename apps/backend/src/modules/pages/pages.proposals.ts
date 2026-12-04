import { z } from 'zod';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { createPages } from './pages.js';

const id = z.number().int().safe().positive();
const name = z.string().trim().min(1).max(40);

export const pageChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), name }).strict(),
  z.object({ op: z.literal('rename'), id, name }).strict(),
  z.object({ op: z.literal('delete'), id, moveTo: id.optional() }).strict(),
  z.object({ op: z.literal('reorder'), ids: z.array(id).max(50) }).strict(),
  z.object({ op: z.literal('assign-group'), id, pageId: id }).strict(),
]);

export const pageProposal = defineProposalHandler({
  kind: 'page',
  change: pageChangeSchema,
  // Pages keep their own ordering; they are not part of the configuration version.
  bumpsVersion: false,
  apply(db, change) {
    const pages = createPages(db, true);
    const outcome =
      change.op === 'create'
        ? pages.create(change.name)
        : change.op === 'rename'
          ? pages.rename(change.id, change.name)
          : change.op === 'delete'
            ? pages.remove(change.id, change.moveTo)
            : change.op === 'reorder'
              ? pages.reorder(change.ids)
              : pages.setGroupPage(change.id, change.pageId);
    if (!outcome.ok) throw new Error(outcome.code);
  },
});
