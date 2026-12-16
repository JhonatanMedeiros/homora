import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import { capacityImports, capacityRules, capacitySeries } from '@homora/db';
import { capacity, portableCapacitySchema } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import { capacityTransaction } from './storage/index.js';
import { capacitySourceExists } from './source-validation.js';
import type { createCapacityRouteContext } from './route-context.js';

type Context = ReturnType<typeof createCapacityRouteContext>;
type Config = ReturnType<typeof portableCapacitySchema.parse>;
function nextGeneration(context: Context, config: Config, sourceId: string) {
  const { db } = context;
  const previous = db
    .select()
    .from(capacitySeries)
    .where(
      and(
        eq(capacitySeries.sourceKind, config.source.kind),
        eq(capacitySeries.sourceId, sourceId),
        eq(capacitySeries.resourceKey, config.resourceKey),
        eq(capacitySeries.metric, config.metric),
      ),
    )
    .orderBy(desc(capacitySeries.generation))
    .limit(1)
    .get();
  if (previous && previous.retiredAt === null) throw new Error('Capacity series already active');
  return (previous?.generation ?? 0) + 1;
}
function bindImported(
  context: Context,
  config: Config,
  sourceId: string,
  draftId: string,
  who: string,
  ip: string,
) {
  const { db, store, audit, sqlite } = context;
  const id = randomUUID();
  const at = Date.now();
  capacityTransaction(sqlite, () => {
    store.register({
      id,
      sourceKind: config.source.kind,
      sourceId,
      resourceKey: config.resourceKey,
      resourceName: config.resourceName,
      metric: config.metric,
      unit: config.metric === 'cpu' ? 'fraction' : 'bytes',
      generation: nextGeneration(context, config, sourceId),
      intervalMs: config.intervalMs,
      createdAt: at,
    });
    if (config.policy)
      db.insert(capacityRules)
        .values({
          seriesId: id,
          policy: JSON.stringify(config.policy),
          state: JSON.stringify({ severity: 'normal', lastAt: null, pending: null }),
          revision: 1,
          enabled: false,
          updatedAt: at,
        })
        .run();
    db.delete(capacityImports).where(eq(capacityImports.id, draftId)).run();
    audit(who, 'capacity-import-bind', id, at, ip);
  });
  return id;
}

function registerImports(app: FastifyInstance, context: Context) {
  const { db } = context;
  registerRoute(app, capacity.imports, () => {
    const drafts = db
      .select()
      .from(capacityImports)
      .limit(500)
      .all()
      .flatMap((row) => {
        try {
          const parsed = portableCapacitySchema.safeParse(JSON.parse(row.payload));
          return parsed.success ? [{ id: row.id, config: parsed.data }] : [];
        } catch {
          return [];
        }
      });
    return { drafts };
  });
}

function registerBindImport(app: FastifyInstance, context: Context) {
  const { db, actor, sqlite } = context;
  registerRoute(app, capacity.bindImport, async ({ params, body, request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    const draft = db.select().from(capacityImports).where(eq(capacityImports.id, params.id)).get();
    if (!draft) return reply.code(404).send(errorBody('not-found'));
    let config: ReturnType<typeof portableCapacitySchema.parse>;
    try {
      config = portableCapacitySchema.parse(JSON.parse(draft.payload));
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
    const sourceId = body.sourceId;
    const source = capacitySourceExists(sqlite, config.source.kind, sourceId, config.source.type);
    if (!source) return reply.code(404).send(errorBody('not-found'));
    try {
      return { id: bindImported(context, config, sourceId, draft.id, who, request.ip) };
    } catch {
      return reply.code(409).send(errorBody('invalid-data'));
    }
  });
}

function registerDiscardImport(app: FastifyInstance, context: Context) {
  const { db, actor, audit, sqlite } = context;
  registerRoute(app, capacity.discardImport, async ({ params, request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    const draft = db
      .select({ id: capacityImports.id })
      .from(capacityImports)
      .where(eq(capacityImports.id, params.id))
      .get();
    if (!draft) return reply.code(404).send(errorBody('not-found'));
    capacityTransaction(sqlite, () => {
      db.delete(capacityImports).where(eq(capacityImports.id, params.id)).run();
      audit(who, 'capacity-import-discard', params.id, Date.now(), request.ip);
    });
  });
}

export function registerCapacityImportRoutes(app: FastifyInstance, context: Context) {
  registerImports(app, context);
  registerBindImport(app, context);
  registerDiscardImport(app, context);
}
