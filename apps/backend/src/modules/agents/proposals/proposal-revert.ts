import type { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { and, eq, sql } from 'drizzle-orm';
import { serviceProposals, syncDatabase } from '@homora/db';
import { createIncidentStore } from '../../monitoring/index.js';
import { createSummaryLayouts } from '../../pages/index.js';
import { createServiceConfiguration } from '../../services/index.js';
import { managedChangeSchema, type ManagedChange } from './managed-proposals.js';
import type { RevertPreview } from '@homora/contracts';

/** Why an approved proposal cannot be reverted; stable codes the MCP and web answers use. */
export class RevertError extends Error {
  readonly code: 'revert-unsupported' | 'revert-superseded' | 'proposal-not-approved';
  constructor(code: RevertError['code']) {
    super(code);
    this.code = code;
  }
}

type Before = Record<string, unknown> | null;
const nameRow = z.object({ name: z.string() }).optional();
const columnsRow = z.object({ columns: z.number().nullable() }).optional();
const publicRow = z.object({ isPublic: z.number() }).optional();
const linkTypeRow = z.object({ name: z.string(), color: z.string() }).optional();
const approvedRow = z.object({ authorId: z.string(), diff: z.string() }).optional();
const tagRows = z.array(z.object({ tag: z.string() }));
const idRows = z.array(z.object({ id: z.number() }));
type Row = Record<string, unknown>;

const unsupported = () => {
  throw new RevertError('revert-unsupported');
};
/** The state was changed after the approval: undoing it now would also undo someone else's work. */
const unless = (condition: boolean) => {
  if (!condition) throw new RevertError('revert-superseded');
};
const sameMembers = (a: unknown[], b: unknown[]) =>
  a.length === b.length && new Set(a).size === new Set([...a, ...b]).size;
/** Builds a list ordered by position, then id, without sorting in place. */
const insertByPosition = (ordered: Row[], row: Row) => {
  const before = (other: Row) =>
    (Number(row.position) - Number(other.position) || Number(row.id) - Number(other.id)) < 0;
  const at = ordered.findIndex((other) => before(other));
  ordered.splice(at < 0 ? ordered.length : at, 0, row);
  return ordered;
};
const rowsOf = (before: Before, key: string) =>
  Array.isArray(before?.[key]) ? (before[key] as Row[]) : [];

function revertNames(db: DatabaseSync, { kind, change }: ManagedChange, before: Before) {
  if ((kind === 'page' || kind === 'group') && change.op === 'rename') {
    const table = kind === 'page' ? 'pages' : 'service_groups';
    const old = rowsOf(before, kind === 'page' ? 'pages' : 'groups').find(
      (row) => row.id === change.id,
    );
    const current = nameRow.parse(
      db.prepare(`SELECT name FROM ${table} WHERE id=?`).get(change.id),
    );
    if (typeof old?.name !== 'string') return unsupported();
    unless(current?.name === change.name);
    return { op: 'rename', id: change.id, name: old.name };
  }
  if (kind === 'group' && change.op === 'set-columns') {
    const old = rowsOf(before, 'groups').find((row) => row.id === change.id);
    const current = columnsRow.parse(
      db.prepare('SELECT columns FROM service_groups WHERE id=?').get(change.id),
    );
    if (!old || !('columns' in old)) return unsupported();
    unless(current !== undefined && current.columns === change.columns);
    return { op: 'set-columns', id: change.id, columns: old.columns };
  }
  return null;
}

function revertOrganization(db: DatabaseSync, { kind, change }: ManagedChange, before: Before) {
  if (kind === 'pin' && change.op !== 'reorder') {
    const pinned = Boolean(
      db.prepare('SELECT 1 FROM service_pins WHERE service_id=?').get(change.serviceId),
    );
    unless(pinned === (change.op === 'pin'));
    return { op: change.op === 'pin' ? 'unpin' : 'pin', serviceId: change.serviceId };
  }
  if (kind === 'tag') {
    const tags = tagRows
      .parse(
        db
          .prepare('SELECT tag FROM service_tags WHERE service_id=? ORDER BY tag')
          .all(change.serviceId),
      )
      .map((row) => row.tag);
    unless(sameMembers(tags, change.tags));
    return { serviceId: change.serviceId, tags: (before?.tags as string[] | undefined) ?? [] };
  }
  const named = revertNames(db, { kind, change } as ManagedChange, before);
  if (named) return named;
  if (kind === 'card-order' && change.op === 'reorder') {
    const old = rowsOf(before, 'services')
      .filter((row) => row.category === change.category)
      .reduce<Row[]>((ordered, row) => insertByPosition(ordered, row), [])
      .map((row) => row.id);
    const current = idRows
      .parse(
        db
          .prepare('SELECT id FROM service_cards WHERE category=? ORDER BY position,id')
          .all(change.category),
      )
      .map((row) => row.id);
    unless(isDeepStrictEqual(current, change.ids));
    unless(sameMembers(old, current));
    return { op: 'reorder', category: change.category, ids: old };
  }
  return null;
}

function revertMonitoring(db: DatabaseSync, { kind, change }: ManagedChange, before: Before) {
  if (kind === 'acknowledgement' && change.op === 'ack') {
    if (before?.acknowledgement !== null) return unsupported();
    unless(
      Boolean(
        db
          .prepare('SELECT 1 FROM service_acknowledgements WHERE service_id=?')
          .get(change.serviceId),
      ),
    );
    return { op: 'clear', serviceId: change.serviceId };
  }
  if (kind === 'public-visibility') {
    const current = publicRow.parse(
      db.prepare('SELECT is_public AS isPublic FROM monitors WHERE id=?').get(change.serviceId),
    );
    unless(current !== undefined && Boolean(current.isPublic) === change.isPublic);
    return { serviceId: change.serviceId, isPublic: !change.isPublic };
  }
  if (kind === 'monitor-settings') {
    const { serviceId, ...settings } = change;
    unless(isDeepStrictEqual(createIncidentStore(db).settingsOf(serviceId), settings));
    if (!before?.settings) return unsupported();
    return { serviceId, ...(before.settings as Row) };
  }
  if (kind === 'dependency') {
    const exists = Boolean(
      db
        .prepare('SELECT 1 FROM service_dependencies WHERE service_id=? AND depends_on_id=?')
        .get(change.serviceId, change.dependsOnId),
    );
    unless(exists === (change.op === 'link'));
    return {
      op: change.op === 'link' ? 'unlink' : 'link',
      serviceId: change.serviceId,
      dependsOnId: change.dependsOnId,
    };
  }
  return null;
}

function revertSettings(db: DatabaseSync, { kind, change }: ManagedChange, before: Before) {
  if (kind === 'summary-layout') {
    const old = (before?.layout ?? null) as {
      revision: number;
      desktop: unknown;
      phone: unknown;
    } | null;
    const current = createSummaryLayouts(db)
      .list()
      .find((layout) => layout.pageId === change.pageId);
    // Each save raises the revision by one, so one more than the proposal's means only it saved.
    unless(current?.revision === change.revision + 1);
    return {
      pageId: change.pageId,
      revision: current!.revision,
      desktop: old?.desktop ?? null,
      phone: old?.phone ?? null,
    };
  }
  if (kind === 'link-type' && change.op === 'update') {
    const old = rowsOf(before, 'linkTypes')[0];
    const current = linkTypeRow.parse(
      db.prepare('SELECT name,color FROM link_types WHERE id=?').get(change.id),
    );
    if (!old) return unsupported();
    unless(
      current !== undefined &&
        (change.name === undefined || current.name === change.name.trim()) &&
        (change.color === undefined || current.color === change.color),
    );
    return { op: 'update', id: change.id, name: old.name, color: old.color };
  }
  if (kind === 'service-defaults') {
    unless(createServiceConfiguration(db).newServicesAllowPrivate() === change.allowPrivate);
    return { allowPrivate: !change.allowPrivate };
  }
  return null;
}

/**
 * The exact inverse of an approved managed change, given what the reviewer saw before it. Throws
 * when there is no exact inverse or when someone changed the same state since the approval.
 */
export function revertOf(db: DatabaseSync, diff: { change?: unknown; before?: unknown }) {
  const parsed = managedChangeSchema.safeParse(diff.change);
  if (!parsed.success) return unsupported();
  const before = (diff.before ?? null) as Before;
  const change =
    revertOrganization(db, parsed.data, before) ??
    revertMonitoring(db, parsed.data, before) ??
    revertSettings(db, parsed.data, before);
  if (change === null) return unsupported();
  return { kind: parsed.data.kind, change } as { kind: ManagedChange['kind']; change: unknown };
}

/** Kinds and operations `revertOf` can invert, for auto-approval eligibility. */
export function isRevertible({ kind, change }: ManagedChange) {
  const op = (change as { op?: string }).op;
  if (kind === 'pin') return op === 'pin' || op === 'unpin';
  if (kind === 'page') return op === 'rename';
  if (kind === 'group') return op === 'rename' || op === 'set-columns';
  if (kind === 'card-order') return op === 'reorder';
  if (kind === 'acknowledgement') return op === 'ack';
  if (kind === 'link-type') return op === 'update';
  return [
    'tag',
    'public-visibility',
    'monitor-settings',
    'dependency',
    'summary-layout',
    'service-defaults',
  ].includes(kind);
}

type Proposed = { id: string; diff: unknown; state: string };

/**
 * Reverts of approved proposals: an agent proposes one for review, and a person can apply one at
 * once (the inbox Undo of an auto-approval). Both go through the ordinary proposal and review path.
 */
export function createProposalReverts(context: {
  sqlite: DatabaseSync;
  transaction: <T>(work: () => T) => T;
  proposeManaged: (authorId: string, input: unknown, options?: { revertOf?: string }) => Proposed;
  decide: (id: string, accept: boolean, human: string) => unknown;
  dryRun: <T>(work: () => T) => T;
}) {
  const { sqlite, transaction, proposeManaged, decide, dryRun } = context;
  function approved(proposalId: string) {
    const row = approvedRow.parse(
      sqlite
        .prepare(
          "SELECT author_id AS authorId,diff FROM service_proposals WHERE id=? AND state='approved'",
        )
        .get(proposalId),
    );
    if (!row) throw new RevertError('proposal-not-approved');
    const diff = JSON.parse(row.diff) as { kind?: string; change?: unknown; before?: unknown };
    if (diff.kind !== 'managed') throw new RevertError('revert-unsupported');
    return { authorId: row.authorId, diff };
  }
  /** The inverse, for the caller to check scopes before proposing it. */
  function inverseOf(proposalId: string) {
    return revertOf(sqlite, approved(proposalId).diff);
  }
  function proposeRevert(authorId: string, proposalId: string) {
    return transaction(() =>
      proposeManaged(authorId, revertOf(sqlite, approved(proposalId).diff), {
        revertOf: proposalId,
      }),
    );
  }
  /** A person undoes an approved change now: proposed on the original author's behalf and approved. */
  function revertNow(proposalId: string, human: string) {
    const { authorId } = approved(proposalId);
    const proposal = proposeRevert(authorId, proposalId);
    decide(proposal.id, true, human);
    sqlite
      .prepare(
        'INSERT INTO audit_events(actor,action,proposal_id,result,created_at,detail) VALUES(?,?,?,?,?,?)',
      )
      .run(human, 'review-revert', proposalId, 'ok', Date.now(), `revert:${proposal.id}`);
    return proposal.id;
  }
  /** The approved proposals that undid this one. */
  const undoers = (proposalId: string) =>
    syncDatabase(sqlite)
      .select({ id: serviceProposals.id })
      .from(serviceProposals)
      .where(
        and(
          eq(serviceProposals.state, 'approved'),
          sql`json_extract(${serviceProposals.diff}, '$.revertOf') = ${proposalId}`,
        ),
      )
      .all();
  /** A revert still in effect: approved, and not itself undone afterwards. */
  const reverted = (proposalId: string) =>
    undoers(proposalId).some((undo) => undoers(undo.id).length === 0);
  /** What Undo would do now: the same steps as `revertNow`, rolled back. Nothing is saved. */
  function previewRevert(proposalId: string, human: string): RevertPreview {
    if (reverted(proposalId)) return 'reverted';
    try {
      dryRun(() => revertNow(proposalId, human));
      return 'clean';
    } catch (error) {
      if (!(error instanceof RevertError)) return 'unavailable';
      if (error.code === 'revert-superseded') return 'superseded';
      return error.code === 'revert-unsupported' ? 'unsupported' : 'unavailable';
    }
  }
  return { inverseOf, proposeRevert, revertNow, previewRevert };
}
