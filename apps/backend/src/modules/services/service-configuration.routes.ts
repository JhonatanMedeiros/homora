import type { FastifyInstance } from 'fastify';
import { groups, services } from '@homora/contracts';
import { ServiceValidationError, isServiceAlias } from '@homora/shared';
import { errorBody, parseId, registerRoute } from '../../core/http/index.js';
import type { AuditLog } from '../../core/audit.js';
import type {
  createMeasurementGuard,
  createObservationStore,
  createServiceMonitor,
  createPublicStatus,
} from '../monitoring/index.js';
import { createSessionAuditor, type createAuth, type SessionAuditor } from '../auth/index.js';
import type { createServiceAttention } from './service-attention.js';
import {
  HostLinkError,
  ServiceLinkError,
  type createServiceConfiguration,
} from './service-configuration.js';

type Configuration = ReturnType<typeof createServiceConfiguration>;
type Monitor = ReturnType<typeof createServiceMonitor>;
type Observations = ReturnType<typeof createObservationStore>;
type Auth = ReturnType<typeof createAuth>;
const publicService = <
  T extends { allowPrivate: number | boolean; checkInsecure: number | boolean },
>(
  row: T,
) => ({
  ...row,
  allowPrivate: Boolean(row.allowPrivate),
  checkInsecure: Boolean(row.checkInsecure),
});

/** A card the form could not save: a taken alias, or the first rule it breaks. */
function saveFailure(error: unknown) {
  if (error instanceof Error && error.message.includes('UNIQUE constraint failed: services.alias'))
    return { status: 409, body: errorBody('alias-exists') };
  return {
    status: 400,
    body: errorBody(
      error instanceof ServiceValidationError ||
        error instanceof HostLinkError ||
        error instanceof ServiceLinkError
        ? error.code
        : 'invalid-data',
    ),
  };
}

export function registerServiceConfigurationRoutes(
  app: FastifyInstance,
  configuration: Configuration,
  monitor: Monitor,
  observations: Observations,
  publicStatus: ReturnType<typeof createPublicStatus>,
  auth: Auth,
  audit: AuditLog,
  attention: ReturnType<typeof createServiceAttention>,
  measurement: Pick<ReturnType<typeof createMeasurementGuard>, 'present'>,
) {
  const record = createSessionAuditor(auth, audit);
  registerRoute(app, services.openAlias, ({ params, reply }) => {
    reply.header('Cache-Control', 'no-store');
    const row = isServiceAlias(params.alias) ? configuration.findAlias(params.alias) : undefined;
    if (!row) return reply.code(404).send(errorBody('not-found'));
    try {
      const url = new URL(row.url);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
        throw new Error();
      return { url: url.href };
    } catch {
      return reply.code(404).send(errorBody('not-found'));
    }
  });
  registerRoute(app, services.list, () => {
    const shared = publicStatus.publicIds();
    const pinned = attention.pinnedIds();
    const pinOrder = new Map(attention.pinnedOrder().map((id, index) => [id, index]));
    return configuration.listServices().map((row) =>
      Object.assign({}, row, {
        isPublic: shared.has(row.id),
        pinned: pinned.has(row.id),
        pinnedPosition: pinOrder.get(row.id) ?? null,
      }),
    );
  });
  registerAttentionRoutes(app, attention, record);
  registerRoute(app, services.defaults, () => ({
    allowPrivate: configuration.newServicesAllowPrivate(),
  }));
  registerRoute(app, services.setDefaults, async ({ body, request }) => {
    const before = configuration.newServicesAllowPrivate();
    configuration.setNewServicesAllowPrivate(body.allowPrivate);
    if (before !== body.allowPrivate)
      await record(
        request,
        'service-defaults-update',
        body.allowPrivate ? 'allow-private:on' : 'allow-private:off',
      );
    return { allowPrivate: body.allowPrivate };
  });
  registerRoute(app, services.status, () => measurement.present(monitor.snapshot()));
  registerRoute(app, services.failureDetails, ({ params, reply }) => {
    try {
      return observations.detail(params.id);
    } catch {
      return reply.code(404).send(errorBody('service-not-found'));
    }
  });
  registerRoute(app, services.uptime, async ({ query, reply }) =>
    // Pre-serialized and shared: a large inventory would otherwise be copied once per request.
    reply
      .type('application/json; charset=utf-8')
      .send(await observations.uptimeBody(query.range ?? '24h')),
  );
  registerRoute(app, services.serviceUptime, ({ params, query, reply }) => {
    const id = parseId(params.id);
    const range = query.range ?? '24h';
    const summary = id === null ? undefined : observations.uptime(range, Date.now(), id)[id];
    return summary ?? reply.code(404).send(errorBody('service-not-found'));
  });
  registerGroupRoutes(app, configuration);
  registerCardRoutes(app, configuration, monitor, record);
}

function registerAttentionRoutes(
  app: FastifyInstance,
  attention: ReturnType<typeof createServiceAttention>,
  record: SessionAuditor,
) {
  registerRoute(app, services.acknowledgements, () => attention.list());
  registerRoute(app, services.pin, async ({ params, body, request, reply }) => {
    if (!attention.setPinned(params.id, body.pinned))
      return reply.code(404).send(errorBody('service-not-found'));
    await record(request, body.pinned ? 'service-pin' : 'service-unpin', `service:${params.id}`);
    return { pinned: body.pinned };
  });
  registerRoute(app, services.acknowledge, async ({ params, body, request, reply }) => {
    const state = attention.acknowledge(params.id, body.incidentId ?? null, body.muteMinutes);
    if (!state) return reply.code(404).send(errorBody('service-not-found'));
    await record(
      request,
      'service-acknowledge',
      `service:${params.id}${body.muteMinutes ? ` mute:${body.muteMinutes}m` : ''}`,
    );
    return state;
  });
  registerRoute(app, services.clearAcknowledgement, async ({ params, request, reply }) => {
    if (!attention.clear(params.id)) return reply.code(404).send(errorBody('service-not-found'));
    await record(request, 'service-acknowledge-clear', `service:${params.id}`);
  });
}

function registerGroupRoutes(app: FastifyInstance, configuration: Configuration) {
  registerRoute(app, groups.list, () => configuration.listGroups());
  registerRoute(app, groups.create, ({ body, reply }) => {
    if (body.pageId !== undefined && !configuration.pageExists(body.pageId))
      return reply.code(404).send(errorBody('page-not-found'));
    try {
      return configuration.createGroup(body.name, body.pageId);
    } catch {
      return reply.code(409).send(errorBody('group-exists'));
    }
  });
  registerRoute(app, groups.rename, ({ params, body, reply }) => {
    try {
      const updated = configuration.renameGroup(params.id, body.name);
      return updated ?? reply.code(404).send(errorBody('group-not-found'));
    } catch {
      return reply.code(409).send(errorBody('group-exists'));
    }
  });
  registerRoute(
    app,
    groups.setColumns,
    ({ params, body, reply }) =>
      configuration.setGroupColumns(params.id, body.columns) ??
      reply.code(404).send(errorBody('group-not-found')),
  );
  registerRoute(app, groups.remove, ({ params, reply }) => {
    const result = configuration.deleteGroup(params.id);
    if (result === 'missing') return reply.code(404).send(errorBody('group-not-found'));
    if (result === 'not-empty') return reply.code(409).send(errorBody('group-not-empty'));
    return { deleted: true as const };
  });
  registerRoute(app, groups.order, ({ body, reply }) =>
    configuration.reorderGroups(body.names)
      ? { ok: true as const }
      : reply.code(400).send(errorBody('invalid-group-order')),
  );
  registerRoute(app, services.order, ({ body, reply }) =>
    configuration.reorderServices(body.category, body.ids)
      ? { ok: true as const }
      : reply.code(400).send(errorBody('invalid-card-order')),
  );
}

function registerCardRoutes(
  app: FastifyInstance,
  configuration: Configuration,
  monitor: Monitor,
  record: SessionAuditor,
) {
  registerRoute(app, services.create, async ({ body, request, reply }) => {
    const { host, links, ...input } = body;
    try {
      // Only the UI create path applies the instance default, and only when the form sent no value.
      const created = configuration.createService(
        { ...input, allowPrivate: input.allowPrivate ?? configuration.newServicesAllowPrivate() },
        host ?? null,
        links,
      );
      if (created.checkInsecure)
        await record(request, 'monitoring-tls-insecure', `service:${created.id}:on`);
      void monitor.invalidate();
      return publicService(created);
    } catch (error) {
      const failure = saveFailure(error);
      return reply.code(failure.status).send(failure.body);
    }
  });
  registerRoute(app, services.update, async ({ params, body, request, reply }) => {
    const { id } = params;
    const { host, links, ...input } = body;
    try {
      const before = configuration.findService(id);
      const updated = configuration.updateService(id, input, host, links);
      if (!updated) return reply.code(404).send(errorBody('service-not-found'));
      if (Boolean(before?.checkInsecure) !== Boolean(updated.checkInsecure))
        await record(
          request,
          'monitoring-tls-insecure',
          `service:${id}:${updated.checkInsecure ? 'on' : 'off'}`,
        );
      void monitor.invalidate();
      return publicService(updated);
    } catch (error) {
      const failure = saveFailure(error);
      return reply.code(failure.status).send(failure.body);
    }
  });
  registerRoute(app, services.setHost, async ({ params, body, request, reply }) => {
    try {
      if (!configuration.setServiceHost(params.id, body.host, body.external))
        return reply.code(404).send(errorBody('service-not-found'));
    } catch (error) {
      if (error instanceof HostLinkError) return reply.code(400).send(errorBody(error.code));
      throw error;
    }
    await record(
      request,
      body.host
        ? 'service-host-link'
        : body.external
          ? 'service-host-external'
          : 'service-host-unlink',
      `service:${params.id}`,
    );
    return { host: body.host, hostExternal: Boolean(body.external) };
  });
  registerRoute(app, services.remove, ({ params, reply }) => {
    const id = parseId(params.id);
    if (id === null) return reply.code(404).send({ deleted: false });
    const deleted = configuration.deleteService(id);
    if (deleted) void monitor.invalidate();
    return reply.code(deleted ? 200 : 404).send({ deleted });
  });
}
