import { createHash, randomBytes } from 'node:crypto';
import { createAgentIdentityService } from '../agent-identities.js';
import type { DatabaseSync } from 'node:sqlite';
import { and, asc, count, desc, eq, gt, isNull } from 'drizzle-orm';
import {
  agentIdentities,
  appSettings,
  serviceLinks,
  serviceProposals,
  syncDatabase,
} from '@homora/db';
import { isCheckTarget, validateService } from '@homora/shared';
import {
  createServiceConfiguration,
  type ServiceChange,
  serviceProposalSchema,
} from '../../services/index.js';
import { createManagedProposalCreator } from './managed-proposal-creator.js';
import { createProposalReviewService } from './proposal-review.js';
import { isIndependentChange, managedChangeSchema, managedHash } from './managed-proposals.js';
import { runbookBaseState } from '../../knowledge/index.js';
import { inventoryBaseState } from '../../inventory/index.js';
import { configurationBaseState, isConfigurationChange } from './configuration-proposals.js';
import { createProposalRefresh } from './proposal-refresh.js';
import { createProposalQueries } from './proposal-queries.js';
import { createProposalReverts } from './proposal-revert.js';
import { createAutoApprovals } from './auto-approval.js';
export { RevertError } from './proposal-revert.js';
import { createProposalBatches } from './proposal-batches.js';
import { proposalById, proposalsOfBatch, type ProposalRow } from './proposal-rows.js';

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const addressWithoutCredentials = (value: string | null | undefined) => {
  if (!value) return true;
  try {
    const address = new URL(value);
    return !address.username && !address.password && !address.search && !address.hash;
  } catch {
    return false;
  }
};
type Diff = ServiceChange;
import { agentChangeSchema } from '../agent-changes.js';
import { AGENT_SCOPES } from '@homora/contracts';
import { z } from 'zod';
export { agentChangeSchema, AGENT_SCOPES };
import { incidentAnnouncements, type IncidentProposalWrite } from './incident-announcements.js';
export type { IncidentProposalWrite };
const effect = (value: unknown) => {
  const d = value as { kind?: unknown; change?: unknown } | null;
  return JSON.stringify(d && typeof d === 'object' && 'kind' in d ? [d.kind, d.change] : value);
};

/** Knowledge and the inventory are private, so only a person hands them out; never a proposal. */
function requireGrantedByPerson(sqlite: DatabaseSync, change: z.output<typeof agentChangeSchema>) {
  if (!('scopes' in change)) return;
  const asked = change.scopes.filter((scope) =>
    ['knowledge:', 'inventory:', 'network:'].some((family) => scope.startsWith(family)),
  );
  if (asked.length === 0) return;
  const held =
    'id' in change
      ? syncDatabase(sqlite)
          .select({ scopes: agentIdentities.scopes })
          .from(agentIdentities)
          .where(eq(agentIdentities.id, change.id))
          .get()?.scopes
      : undefined;
  const kept = z.array(z.string()).parse(JSON.parse(held ?? '[]'));
  if (asked.some((scope) => !kept.includes(scope))) throw new Error('Scope denied');
}

export function createProposalService(
  sqlite: DatabaseSync,
  configuration = createServiceConfiguration(sqlite),
  onConnectionDeleted: (id: number) => void = () => {},
  onIncidentWrite: (write: IncidentProposalWrite) => void = () => {},
) {
  const configHash = configuration.configHash;
  const orm = syncDatabase(sqlite);
  const batchContext = { insideBatch: false, currentBatchId: null as string | null };
  const transaction = <T>(work: () => T): T =>
    batchContext.insideBatch ? work() : configuration.transaction(work);
  /**
   * Runs a proposal creation and undoes everything it wrote, audit included: the caller learns
   * whether the change is valid and what the reviewer would see, and nothing is saved.
   */
  function dryRun<T>(work: () => T): T {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      return work();
    } finally {
      sqlite.exec('ROLLBACK');
    }
  }
  function proposalTtlMinutes() {
    const row = orm
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, 'proposal_ttl_minutes'))
      .get();
    const value = Number(row?.value ?? 15);
    if (!Number.isInteger(value) || value < 1 || value > 120)
      throw new Error('Invalid proposal TTL');
    return value;
  }
  function setProposalTtlMinutes(value: number, human: string) {
    if (!Number.isInteger(value) || value < 1 || value > 120)
      throw new Error('Invalid proposal TTL');
    return configuration.transaction(() => {
      sqlite
        .prepare(
          "INSERT INTO app_settings(key,value) VALUES('proposal_ttl_minutes',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        )
        .run(String(value));
      sqlite
        .prepare(
          'INSERT INTO audit_events(actor,action,proposal_id,result,created_at) VALUES(?,?,?,?,?)',
        )
        .run(human, 'proposal-ttl-update', null, 'ok', Date.now());
    });
  }
  function checkPending(authorId: string) {
    const pending =
      orm
        .select({ n: count() })
        .from(serviceProposals)
        .where(
          and(
            eq(serviceProposals.authorId, authorId),
            eq(serviceProposals.state, 'pending'),
            gt(serviceProposals.expiresAt, Date.now()),
          ),
        )
        .get()?.n ?? 0;
    if (pending >= 100) throw new Error('Pending proposal limit reached');
  }
  /** Only an identical probe already in place matters to a new one. */
  const existingProbe = (name: string, address: string) =>
    sqlite
      .prepare(
        'SELECT m.* FROM monitors m WHERE NOT EXISTS (SELECT 1 FROM services s WHERE s.id=m.id) AND m.name=? AND m.check_url=? ORDER BY m.id',
      )
      .all(name, address);
  // The trailing `null` keeps the hashes of pending proposals created before this change. An
  // incident note goes stale only if its incident goes away or changes state.
  const managedBaseHash = (change?: import('./managed-proposals.js').ManagedChange) =>
    // A runbook depends on nothing in the configuration, only on itself.
    change?.kind === 'runbook'
      ? hash(['runbook', runbookBaseState(sqlite, change.change)])
      : change?.kind === 'inventory'
        ? hash(['inventory', inventoryBaseState(sqlite, change.change)])
        : hash([
            managedHash(sqlite),
            change && isConfigurationChange(change)
              ? configurationBaseState(sqlite, change)
              : change?.kind === 'pin'
                ? change.change.op === 'reorder'
                  ? {
                      pins: sqlite.prepare('SELECT * FROM service_pins ORDER BY service_id').all(),
                      order:
                        sqlite
                          .prepare("SELECT value FROM app_settings WHERE key='service_pin_order'")
                          .get() ?? null,
                    }
                  : (sqlite
                      .prepare('SELECT * FROM service_pins WHERE service_id=?')
                      .get(change.change.serviceId) ?? null)
                : change?.kind === 'link'
                  ? sqlite
                      .prepare('SELECT * FROM integration_resource_links WHERE service_id=?')
                      .all(change.change.serviceId)
                  : change?.kind === 'acknowledgement'
                    ? {
                        acknowledgements: sqlite
                          .prepare('SELECT * FROM service_acknowledgements WHERE service_id=?')
                          .all(change.change.serviceId),
                        incidents: sqlite
                          .prepare(
                            'SELECT id,service_id,ended_at FROM service_incidents WHERE service_id=? ORDER BY id',
                          )
                          .all(change.change.serviceId),
                      }
                    : change?.kind === 'public-visibility'
                      ? (sqlite
                          .prepare('SELECT id,is_public FROM monitors WHERE id=?')
                          .get(change.change.serviceId) ?? null)
                      : change?.kind === 'tag'
                        ? sqlite
                            .prepare(
                              'SELECT service_id,tag FROM service_tags WHERE service_id=? ORDER BY tag',
                            )
                            .all(change.change.serviceId)
                        : change?.kind === 'probe'
                          ? change.change.op === 'create'
                            ? existingProbe(change.change.probe.name, change.change.probe.address)
                            : sqlite
                                .prepare(
                                  'SELECT m.* FROM monitors m WHERE NOT EXISTS (SELECT 1 FROM services s WHERE s.id=m.id) AND m.id=?',
                                )
                                .all(change.change.id)
                          : change?.kind === 'incident-update'
                            ? (sqlite
                                .prepare(
                                  'SELECT id,service_id,ended_at,origin FROM service_incidents WHERE id=?',
                                )
                                .get(change.change.incidentId) ?? null)
                            : change?.kind === 'incident-report'
                              ? sqlite
                                  .prepare(
                                    "SELECT id FROM service_incidents WHERE service_id=? AND origin='manual' AND ended_at IS NULL",
                                  )
                                  .all(change.change.serviceId)
                              : change?.kind === 'service-link'
                                ? orm
                                    .select({
                                      id: serviceLinks.id,
                                      service_id: serviceLinks.serviceId,
                                      type_id: serviceLinks.typeId,
                                      name: serviceLinks.name,
                                      url: serviceLinks.url,
                                      open_target: serviceLinks.openTarget,
                                      position: serviceLinks.position,
                                    })
                                    .from(serviceLinks)
                                    .where(eq(serviceLinks.serviceId, change.change.serviceId))
                                    .orderBy(asc(serviceLinks.position), asc(serviceLinks.id))
                                    .all()
                                : null,
          ]);
  /**
   * A pending proposal that already asks for exactly this (same kind, same change, same base), so
   * a repeated suggestion returns it instead of queueing a second creation. Batch items never match.
   */
  function findDuplicate(diff: unknown, baseHash: string, baseVersion?: number) {
    if (batchContext.currentBatchId) return null;
    const wanted = effect(diff);
    const rows = orm
      .select({
        id: serviceProposals.id,
        diff: serviceProposals.diff,
        expiresAt: serviceProposals.expiresAt,
        baseVersion: serviceProposals.baseVersion,
      })
      .from(serviceProposals)
      .where(
        and(
          eq(serviceProposals.state, 'pending'),
          isNull(serviceProposals.batchId),
          gt(serviceProposals.expiresAt, Date.now()),
          eq(serviceProposals.baseHash, baseHash),
        ),
      )
      .orderBy(desc(serviceProposals.createdAt))
      .all();
    const match = rows.find(
      (row) =>
        (baseVersion === undefined || row.baseVersion === baseVersion) &&
        effect(JSON.parse(row.diff)) === wanted,
    );
    return match
      ? {
          id: match.id,
          diff: JSON.parse(match.diff) as unknown,
          expiresAt: match.expiresAt,
          state: 'pending' as const,
        }
      : null;
  }
  const {
    issue,
    authenticate,
    revoke,
    rotate,
    list: listAgents,
  } = createAgentIdentityService(sqlite);
  function propose(authorId: string, input: unknown, guard?: () => boolean) {
    const parsed = serviceProposalSchema.safeParse(input);
    if (!parsed.success) throw new Error('Invalid proposal');
    const d = parsed.data;
    let diff: Diff;
    if (d.op === 'delete') {
      if (!configuration.findService(d.id)) throw new Error('Service not found');
      diff = { op: 'delete', id: d.id };
    } else {
      const service = validateService(d.service);
      if (d.op === 'create') {
        service.position = configuration.nextServicePosition(service.category);
        service.allowPrivate = d.service.allowPrivate === true;
        service.openTarget ??= 'new-tab';
        service.checkType ??= 'http';
        service.checkInterval ??= null;
      } else {
        const current = configuration.findService(d.id);
        if (!current) throw new Error('Service not found');
        service.position = d.service.position === undefined ? current.position : d.service.position;
        service.allowPrivate =
          d.service.allowPrivate === undefined
            ? Boolean(current.allowPrivate)
            : d.service.allowPrivate;
        if (service.openTarget === undefined) service.openTarget = current.openTarget;
        if (service.checkType === undefined) service.checkType = current.checkType;
        if (service.checkInterval === undefined) service.checkInterval = current.checkInterval;
        if (service.expectedStatus === undefined) service.expectedStatus = current.expectedStatus;
        if (service.checkPath === undefined) service.checkPath = current.checkPath;
        if (service.checkUrl === undefined) service.checkUrl = current.checkUrl;
        if (service.checkMatch === undefined) service.checkMatch = current.checkMatch;
        if (service.alias === undefined) service.alias = current.alias ?? null;
        if (service.checkInsecure === undefined)
          service.checkInsecure = Boolean(current.checkInsecure);
      }
      if (service.checkInsecure && !service.allowPrivate) throw new Error('Invalid proposal');
      if (!isCheckTarget(service.checkType ?? 'http', service.checkUrl))
        throw new Error('Invalid proposal');
      if (d.op === 'create') configuration.checkNewServicePage(service.category, d.page);
      diff =
        d.op === 'create'
          ? { op: 'create', service, ...(d.page ? { page: d.page } : {}) }
          : { op: 'update', id: d.id, service };
    }
    const id = randomBytes(16).toString('hex'),
      now = Date.now();
    const baseVersion = configuration.version();
    return transaction(() => {
      if (guard && !guard()) throw new Error('Source unavailable');
      const duplicate = findDuplicate(diff, configHash(), baseVersion);
      if (duplicate) return duplicate;
      checkPending(authorId);
      const expiresAt = now + proposalTtlMinutes() * 60_000;
      sqlite
        .prepare(
          'INSERT INTO service_proposals(id,author_id,diff,base_hash,base_version,expires_at,state,created_at,batch_id) VALUES(?,?,?,?,?,?,?,?,?)',
        )
        .run(
          id,
          authorId,
          JSON.stringify(diff),
          configHash(),
          baseVersion,
          expiresAt,
          'pending',
          now,
          batchContext.currentBatchId,
        );
      sqlite
        .prepare(
          'INSERT INTO audit_events(actor,action,proposal_id,result,created_at) VALUES(?,?,?,?,?)',
        )
        .run(authorId, 'proposal', id, 'created', now);
      return { id, diff, expiresAt, state: 'pending' };
    });
  }
  const proposeManaged = createManagedProposalCreator({
    sqlite,
    configuration,
    transaction,
    checkPending,
    managedBaseHash,
    proposalTtlMinutes,
    getBatchId: () => batchContext.currentBatchId,
    findDuplicate,
  });
  function proposeAgent(authorId: string, input: unknown) {
    const change = agentChangeSchema.parse(input);
    return transaction(() => {
      checkPending(authorId);
      const author = orm
        .select({ scopes: agentIdentities.scopes })
        .from(agentIdentities)
        .where(and(eq(agentIdentities.id, authorId), isNull(agentIdentities.revokedAt)))
        .get();
      const allowed = z
        .array(z.enum(AGENT_SCOPES))
        .parse(JSON.parse(author?.scopes ?? 'null') as unknown);
      if (
        !allowed.includes('agents:propose') ||
        ('scopes' in change && change.scopes.some((scope) => !allowed.includes(scope)))
      )
        throw new Error('Scope denied');
      requireGrantedByPerson(sqlite, change);
      const target =
        'id' in change
          ? sqlite
              .prepare(
                'SELECT id,name,scopes,revoked_at AS revokedAt,token_hash AS tokenHash FROM agent_identities WHERE id=?',
              )
              .get(change.id)
          : null;
      if ('id' in change && (!target || target.revokedAt !== null))
        throw new Error('Identity unavailable');
      const before = target
        ? { id: target.id, name: target.name, scopes: JSON.parse(String(target.scopes)) as unknown }
        : null;
      const diff = { kind: 'agent', change, before };
      const duplicate = findDuplicate(diff, hash(target));
      if (duplicate) return duplicate;
      const id = randomBytes(16).toString('hex');
      const now = Date.now();
      const expiresAt = now + proposalTtlMinutes() * 60_000;
      sqlite
        .prepare(
          'INSERT INTO service_proposals(id,author_id,diff,base_hash,base_version,expires_at,state,created_at) VALUES(?,?,?,?,?,?,?,?)',
        )
        .run(
          id,
          authorId,
          JSON.stringify(diff),
          hash(target),
          configuration.version(),
          expiresAt,
          'pending',
          now,
        );
      sqlite
        .prepare(
          'INSERT INTO audit_events(actor,action,proposal_id,result,created_at) VALUES(?,?,?,?,?)',
        )
        .run(authorId, 'proposal', id, 'created', now);
      return { id, diff, expiresAt, state: 'pending' };
    });
  }
  const { proposeBatch, recreate } = createProposalBatches({
    sqlite,
    configuration,
    context: batchContext,
    proposeService: propose,
    proposeManaged,
    proposeAgent,
  });
  const {
    decide: review,
    decideBatch,
    undoRejection,
  } = createProposalReviewService({
    sqlite,
    configuration,
    agentChangeSchema,
    managedBaseHash,
    configHash,
    issue,
    revoke,
    rotate,
  });
  function decideBatchAndAnnounce(batchId: string, accept: boolean, human: string) {
    const rows = orm
      .select({ diff: serviceProposals.diff })
      .from(serviceProposals)
      .where(eq(serviceProposals.batchId, batchId))
      .all();
    const announce = incidentAnnouncements(
      sqlite,
      rows.map((row) => row.diff),
      onIncidentWrite,
    );
    const decision = decideBatch(batchId, accept, human);
    if (decision === 'approved') announce();
    return decision;
  }
  function decide(id: string, accept: boolean, human: string, guard?: () => void) {
    const row = orm
      .select({ diff: serviceProposals.diff })
      .from(serviceProposals)
      .where(eq(serviceProposals.id, id))
      .get();
    const announce = incidentAnnouncements(sqlite, row ? [row.diff] : [], onIncidentWrite);
    const decision = review(id, accept, human, guard);
    if (decision === 'approved') announce();
    if (decision === 'approved' && row) {
      const decoded = JSON.parse(row.diff) as {
        kind?: string;
        change?: { kind?: string; change?: { id?: number } };
      };
      if (
        decoded.kind === 'managed' &&
        decoded.change?.kind === 'connection-delete' &&
        decoded.change.change?.id
      )
        onConnectionDeleted(decoded.change.change.id);
    }
    return decision;
  }
  /** The exact service change and current card reviewed on the phone. */
  function phoneReview(id: string) {
    const row = proposalById(sqlite, id);
    if (!row || row.state !== 'pending' || row.expires_at <= Date.now() || row.batch_id)
      throw new Error('Proposal is unavailable');
    const parsed = serviceProposalSchema.safeParse(JSON.parse(row.diff) as unknown);
    if (!parsed.success) throw new Error('Proposal is unavailable');
    if (row.base_version !== configuration.version() || row.base_hash !== configHash())
      throw new Error('Configuration has changed');
    const change = parsed.data;
    if (
      change.op !== 'delete' &&
      (!addressWithoutCredentials(change.service.url) ||
        !addressWithoutCredentials(change.service.checkUrl))
    )
      throw new Error('Proposal is unavailable');
    const before =
      change.op === 'create'
        ? null
        : (configuration.listServices().find((item) => item.id === change.id) ?? null);
    if (change.op !== 'create' && !before) throw new Error('Proposal is unavailable');
    if (
      before &&
      (!addressWithoutCredentials(before.url) ||
        !addressWithoutCredentials(before.checkUrl) ||
        before.links.some((link) => !addressWithoutCredentials(link.url)))
    )
      throw new Error('Proposal is unavailable');
    const author = orm
      .select({ name: agentIdentities.name })
      .from(agentIdentities)
      .where(eq(agentIdentities.id, row.author_id))
      .get();
    const representation = {
      id: row.id,
      author: author?.name ?? row.author_id,
      expiresAt: row.expires_at,
      before,
      change,
    };
    return { ...representation, version: hash([representation, row.base_version, row.base_hash]) };
  }
  const phoneStateOf = (item: ProposalRow, batch: boolean): 'pending' | 'stale' | 'unknown' => {
    if (item.state !== 'pending' || item.expires_at <= Date.now()) return 'stale';
    try {
      const decoded: unknown = JSON.parse(item.diff);
      if (typeof decoded !== 'object' || decoded === null) return 'unknown';
      if ('kind' in decoded && decoded.kind === 'agent' && 'change' in decoded) {
        const parsed = agentChangeSchema.safeParse(decoded.change);
        if (!parsed.success || batch) return 'unknown';
        const target =
          'id' in parsed.data
            ? (orm
                .select({
                  id: agentIdentities.id,
                  name: agentIdentities.name,
                  scopes: agentIdentities.scopes,
                  revokedAt: agentIdentities.revokedAt,
                  tokenHash: agentIdentities.tokenHash,
                })
                .from(agentIdentities)
                .where(eq(agentIdentities.id, parsed.data.id))
                .get() ?? null)
            : null;
        return hash(target) === item.base_hash &&
          (!('id' in parsed.data) || (target && target.revokedAt === null))
          ? 'pending'
          : 'stale';
      }
      if ('kind' in decoded && decoded.kind === 'managed' && 'change' in decoded) {
        const parsed = managedChangeSchema.safeParse(decoded.change);
        if (!parsed.success) return 'unknown';
        const versionMatches =
          item.base_version === configuration.version() ||
          (!batch && isIndependentChange(parsed.data));
        return versionMatches && item.base_hash === managedBaseHash(parsed.data)
          ? 'pending'
          : 'stale';
      }
      if (!serviceProposalSchema.safeParse(decoded).success) return 'unknown';
      return item.base_version === configuration.version() && item.base_hash === configHash()
        ? 'pending'
        : 'stale';
    } catch {
      return 'unknown';
    }
  };
  function phonePendingState(row: ProposalRow): 'pending' | 'stale' | 'unknown' {
    if (!row.batch_id) return phoneStateOf(row, false);
    const states = proposalsOfBatch(sqlite, row.batch_id).map((item) => phoneStateOf(item, true));
    return states.includes('stale')
      ? 'stale'
      : states.length > 0 && states.every((state) => state === 'pending')
        ? 'pending'
        : 'unknown';
  }
  /** Pending items only, in stable bounded pages; unsupported changes remain web-only. */
  function phonePending(after?: string) {
    const rows = orm
      .select({
        id: serviceProposals.id,
        author: serviceProposals.authorId,
        name: agentIdentities.name,
        expiresAt: serviceProposals.expiresAt,
        diff: serviceProposals.diff,
        batchId: serviceProposals.batchId,
      })
      .from(serviceProposals)
      .leftJoin(agentIdentities, eq(serviceProposals.authorId, agentIdentities.id))
      .where(
        and(
          eq(serviceProposals.state, 'pending'),
          gt(serviceProposals.expiresAt, Date.now()),
          after ? gt(serviceProposals.id, after) : undefined,
        ),
      )
      .orderBy(asc(serviceProposals.id))
      .limit(51)
      .all();
    const page = rows.slice(0, 50);
    return {
      items: page.map((row) => {
        let supported: boolean;
        const proposal = proposalById(sqlite, row.id);
        const state = proposal ? phonePendingState(proposal) : 'unknown';
        try {
          supported = !row.batchId && serviceProposalSchema.safeParse(JSON.parse(row.diff)).success;
          if (supported && state === 'pending') phoneReview(row.id);
        } catch {
          supported = false;
        }
        return {
          id: row.id,
          author: row.name ?? row.author,
          expiresAt: row.expiresAt,
          supported,
          state,
        };
      }),
      next: rows.length > page.length ? (page.at(-1)?.id ?? null) : null,
    };
  }
  function decidePhone(
    id: string,
    accept: boolean,
    human: string,
    version: string,
    authorize: () => boolean,
  ) {
    return decide(id, accept, human, () => {
      if (!authorize()) throw new Error('Credential unavailable');
      if (phoneReview(id).version !== version) throw new Error('Configuration has changed');
    });
  }
  function phoneReviewAs(id: string, authorize: () => boolean) {
    return configuration.transaction(() => {
      if (!authorize()) throw new Error('Credential unavailable');
      return phoneReview(id);
    });
  }
  function phonePendingAs(after: string | undefined, authorize: () => boolean) {
    return configuration.transaction(() => {
      if (!authorize()) throw new Error('Credential unavailable');
      return phonePending(after);
    });
  }
  function phonePendingStateAs(id: string, authorize: () => boolean) {
    return configuration.transaction(() => {
      if (!authorize()) throw new Error('Credential unavailable');
      const row = proposalById(sqlite, id);
      if (!row) throw new Error('Proposal is unavailable');
      return phonePendingState(row);
    });
  }
  const { refresh, refreshStale, reasonFor } = createProposalRefresh({
    sqlite,
    configuration,
    configHash,
    managedBaseHash,
  });
  const { inverseOf, proposeRevert, revertNow, previewRevert } = createProposalReverts({
    sqlite,
    transaction,
    proposeManaged,
    decide,
    dryRun,
  });
  const autoApprovals = createAutoApprovals({
    sqlite,
    transaction: configuration.transaction,
    decide,
    decideBatch: decideBatchAndAnnounce,
  });
  const { list, listOwn, getOwn, withdraw } = createProposalQueries({
    sqlite,
    configuration,
    configHash,
    managedBaseHash,
    staleReason: reasonFor,
  });
  return {
    issue,
    authenticate,
    revoke,
    rotate,
    propose,
    // Agent proposals go through the auto-approval policy a person may have set (ADR 0048).
    proposeManaged: (authorId: string, input: unknown) =>
      autoApprovals.afterProposal(authorId, proposeManaged(authorId, input)),
    proposeBatch: (authorId: string, items: { kind: string; change: unknown }[]) =>
      autoApprovals.afterBatch(authorId, proposeBatch(authorId, items)),
    autoApprovalPolicy: autoApprovals.policy,
    setAutoApprovalPolicy: autoApprovals.setPolicy,
    proposeAgent,
    proposeRevert,
    revertInverse: inverseOf,
    revertNow,
    previewRevert,
    dryRun,
    recreate,
    proposalTtlMinutes,
    setProposalTtlMinutes,
    decide,
    phoneReview,
    decidePhone,
    phonePending,
    phoneReviewAs,
    phonePendingAs,
    phonePendingStateAs,
    decideBatch: decideBatchAndAnnounce,
    undoRejection,
    list,
    listAgents,
    listOwn,
    getOwn,
    withdraw,
    refresh,
    refreshStale,
    configHash,
  };
}

export * from './configuration-proposals.js';
export * from './managed-proposals.js';
export { BatchItemError } from './proposal-batches.js';
