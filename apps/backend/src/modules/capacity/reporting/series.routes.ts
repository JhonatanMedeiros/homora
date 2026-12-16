import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { capacityIncidents, capacityRules, capacitySeries, monitors } from '@homora/db';
import { capacity } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import { capacityTransaction } from '../storage/index.js';
import { capacitySourceExists } from '../source-validation.js';
import type { createCapacityRouteContext } from '../route-context.js';

const validResource = (kind: string, key: string, metric: string) =>
  kind === 'agent'
    ? /^[a-z0-9][a-z0-9_-]{0,63}$/u.test(key) && (metric === 'disk' || key === 'host')
    : /^node:[A-Za-z0-9][A-Za-z0-9-]{0,62}$/u.test(key) ||
      (metric !== 'disk' && /^guest:(qemu|lxc):[1-9][0-9]*$/u.test(key));

type Context = ReturnType<typeof createCapacityRouteContext>;

function registerCreate(app: FastifyInstance, context: Context) {
  const { db, store, actor, audit, sqlite } = context;
  registerRoute(app, capacity.create, async ({ body, request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    if (!validResource(body.sourceKind, body.resourceKey, body.metric))
      return reply.code(400).send(errorBody('invalid-data'));
    const source = capacitySourceExists(sqlite, body.sourceKind, body.sourceId);
    if (!source) return reply.code(404).send(errorBody('not-found'));
    const id = randomUUID();
    const at = Date.now();
    try {
      capacityTransaction(sqlite, () => {
        const previous = db
          .select()
          .from(capacitySeries)
          .where(
            and(
              eq(capacitySeries.sourceKind, body.sourceKind),
              eq(capacitySeries.sourceId, body.sourceId),
              eq(capacitySeries.resourceKey, body.resourceKey),
              eq(capacitySeries.metric, body.metric),
            ),
          )
          .orderBy(desc(capacitySeries.generation))
          .limit(1)
          .get();
        if (previous && previous.retiredAt === null)
          throw new Error('Capacity series already active');
        store.register({
          ...body,
          id,
          generation: (previous?.generation ?? 0) + 1,
          unit: body.metric === 'cpu' ? 'fraction' : 'bytes',
          createdAt: at,
        });
        audit(who, 'capacity-series-create', id, at, request.ip);
      });
      return { id };
    } catch {
      return reply.code(409).send(errorBody('invalid-data'));
    }
  });
}

function registerRule(app: FastifyInstance, context: Context) {
  const { db, store, actor, audit, sqlite } = context;
  registerRoute(app, capacity.configure, async ({ params, body, request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    const row = db
      .select()
      .from(capacitySeries)
      .where(and(eq(capacitySeries.id, params.id), isNull(capacitySeries.retiredAt)))
      .get();
    if (!row) return reply.code(404).send(errorBody('not-found'));
    if (row.intervalMs !== body.intervalMs) return reply.code(400).send(errorBody('invalid-data'));
    const at = Date.now();
    const revision = capacityTransaction(sqlite, () => {
      const value = store.configure(params.id, body, at);
      audit(who, 'capacity-rule-update', params.id, at, request.ip);
      return value;
    });
    return { revision };
  });
}

function registerMaintenance(app: FastifyInstance, context: Context) {
  const { db, actor, audit, sqlite } = context;
  registerRoute(app, capacity.bindMaintenance, async ({ params, body, request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    const row = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .where(and(eq(capacitySeries.id, params.id), isNull(capacitySeries.retiredAt)))
      .get();
    if (!row) return reply.code(404).send(errorBody('not-found'));
    if (
      body.serviceId !== null &&
      !db.select({ id: monitors.id }).from(monitors).where(eq(monitors.id, body.serviceId)).get()
    )
      return reply.code(404).send(errorBody('not-found'));
    const at = Date.now();
    capacityTransaction(sqlite, () => {
      db.update(capacitySeries)
        .set({ maintenanceServiceId: body.serviceId })
        .where(eq(capacitySeries.id, params.id))
        .run();
      db.update(capacityRules)
        .set({
          state: sql`json_set(${capacityRules.state}, '$.lastAt', null, '$.pending', null)`,
          maintenanceState: null,
        })
        .where(eq(capacityRules.seriesId, params.id))
        .run();
      audit(
        who,
        'capacity-maintenance-bind',
        `${params.id}:${body.serviceId ?? 'none'}`,
        at,
        request.ip,
      );
    });
  });
}

function registerRetirement(app: FastifyInstance, context: Context) {
  const { db, store, actor, audit, sqlite } = context;
  const retireOrDisable = (id: string, now: number, retire: boolean) => {
    store.cancelPending(id);
    db.update(capacityIncidents)
      .set({ endedAt: now, disposition: retire ? 'source-retired' : 'rule-disabled' })
      .where(and(eq(capacityIncidents.seriesId, id), isNull(capacityIncidents.endedAt)))
      .run();
    db.update(capacityRules)
      .set({ enabled: false, updatedAt: now })
      .where(eq(capacityRules.seriesId, id))
      .run();
    if (retire)
      db.update(capacitySeries).set({ retiredAt: now }).where(eq(capacitySeries.id, id)).run();
  };
  for (const [contract, retire] of [
    [capacity.retire, true],
    [capacity.disableRule, false],
  ] as const) {
    registerRoute(app, contract, async ({ params, request, reply }) => {
      const who = await actor(request);
      if (!who) return reply.code(401).send(errorBody('auth-required'));
      const row = db
        .select({ id: capacitySeries.id })
        .from(capacitySeries)
        .where(and(eq(capacitySeries.id, params.id), isNull(capacitySeries.retiredAt)))
        .get();
      if (!row) return reply.code(404).send(errorBody('not-found'));
      const at = Date.now();
      capacityTransaction(sqlite, () => {
        retireOrDisable(params.id, at, retire);
        audit(
          who,
          retire ? 'capacity-series-retire' : 'capacity-rule-disable',
          params.id,
          at,
          request.ip,
        );
      });
    });
  }
}

export function registerCapacitySeriesRoutes(app: FastifyInstance, context: Context) {
  registerCreate(app, context);
  registerRule(app, context);
  registerMaintenance(app, context);
  registerRetirement(app, context);
}
