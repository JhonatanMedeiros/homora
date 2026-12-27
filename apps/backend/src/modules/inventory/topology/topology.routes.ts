import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { networkTopologyRoutes as routes } from '@homora/contracts';
import type { EventBus } from '../../../core/events.js';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import type { Collects } from '../devices/index.js';
import { answer } from '../errors.js';
import type { MonitorStates } from '../monitor-links.js';
import {
  createTopologyLink,
  endAccessPointLinks,
  endTopologyLink,
  removeTopologyLink,
} from './links.js';
import { readTopology } from './topology.js';

type Dependencies = {
  db: DatabaseSync;
  writer: PersonWriter;
  states: MonitorStates;
  collects: Collects;
  events: EventBus;
};

export function registerTopologyRoutes(
  app: FastifyInstance,
  { db, writer, states, collects, events }: Dependencies,
) {
  events.subscribe('connection.changed', ({ connectionId }) =>
    endAccessPointLinks(db, connectionId),
  );

  /** The audit names the link by number, never what it joins. */
  const write = async <T>(
    request: FastifyRequest,
    reply: Parameters<typeof answer>[0],
    work: () => T,
    detail: (result: T) => string,
  ) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const result = work();
      record('inventory-link', detail(result));
      return result;
    });
  };

  registerRoute(app, routes.get, ({ query }) => readTopology(db, states, collects, query.view));
  registerRoute(app, routes.createLink, ({ body, request, reply }) =>
    write(
      request,
      reply,
      () => ({ id: createTopologyLink(db, body) }),
      (created) => `topology:${created.id}`,
    ),
  );
  for (const [route, apply] of [
    [routes.endLink, endTopologyLink],
    [routes.removeLink, removeTopologyLink],
  ] as const)
    registerRoute(app, route, ({ params, request, reply }) =>
      write(
        request,
        reply,
        () => {
          apply(db, Number(params.id));
          return { ok: true as const };
        },
        () => `topology:${params.id}`,
      ),
    );
}
