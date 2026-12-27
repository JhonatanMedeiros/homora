import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  networkConsumerRoutes as consumers,
  networkDeviceRoutes as devices,
  networkEventRoutes as events,
  networkSourceRoutes as sources,
  networkWifiRoutes as wifi,
} from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import { answer } from '../errors.js';
import { listConsumers } from './consumer-views.js';
import { listNetworkEvents } from './event-views.js';
import type { MonitorStates } from '../monitor-links.js';
import { listDeviceSources, setDeviceSource, type Collects } from './device-sources.js';
import { getDevice, listDevices } from './device-views.js';
import {
  adoptDevice,
  createDevice,
  eraseDeviceHistory,
  removeDevice,
  updateDevice,
} from './device-writes.js';
import { linkSighting, unlinkSighting } from './sighting-links.js';
import { listWifi } from './wifi-views.js';

const BODY = { bodyLimit: 100_000 };

export type DeviceRouteDependencies = {
  db: DatabaseSync;
  writer: PersonWriter;
  states: MonitorStates;
  collects: Collects;
  /** Collection was just turned on for this connection. */
  onConsent: (connectionId: number) => void;
};

export function registerDeviceRoutes(
  app: FastifyInstance,
  { db, writer, states, collects, onConsent }: DeviceRouteDependencies,
) {
  /** The audit names the record or connection, never an address or a hardware identifier. */
  const write = async <T>(
    request: FastifyRequest,
    reply: Parameters<typeof answer>[0],
    detail: (result: T) => string,
    work: () => T,
  ) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const result = work();
      record('inventory-device', detail(result));
      return result;
    });
  };
  const ok = { ok: true as const };

  registerRoute(app, devices.list, ({ query }) => listDevices(db, states, query));
  registerRoute(app, devices.get, ({ params, reply }) =>
    answer(reply, () => getDevice(db, states, params.uid)),
  );
  registerRoute(
    app,
    devices.create,
    ({ body, request, reply }) => {
      const { categoryUid, ...input } = body;
      return write(
        request,
        reply,
        (created: { uid: string }) => created.uid,
        () => ({ uid: createDevice(db, input, categoryUid) }),
      );
    },
    BODY,
  );
  registerRoute(app, devices.adopt, ({ params, body, request, reply }) =>
    write(
      request,
      reply,
      () => params.uid,
      () => ({ uid: adoptDevice(db, params.uid, body) }),
    ),
  );
  registerRoute(
    app,
    devices.update,
    ({ params, body, request, reply }) =>
      write(
        request,
        reply,
        () => params.uid,
        () => ({ uid: updateDevice(db, params.uid, body) }),
      ),
    BODY,
  );
  registerRoute(app, devices.remove, ({ params, request, reply }) =>
    write(
      request,
      reply,
      () => params.uid,
      () => {
        removeDevice(db, params.uid);
        return ok;
      },
    ),
  );
  registerRoute(app, devices.eraseHistory, ({ params, request, reply }) =>
    write(
      request,
      reply,
      () => params.uid,
      () => {
        eraseDeviceHistory(db, params.uid);
        return ok;
      },
    ),
  );
  for (const [route, apply] of [
    [devices.link, linkSighting],
    [devices.unlink, unlinkSighting],
  ] as const)
    registerRoute(app, route, ({ params, request, reply }) =>
      write(
        request,
        reply,
        () => params.uid,
        () => {
          apply(db, params.uid, Number(params.id));
          return ok;
        },
      ),
    );
  registerRoute(app, sources.list, () => listDeviceSources(db, collects));
  registerRoute(app, wifi.list, () => listWifi(db, collects));
  registerRoute(app, events.list, ({ query, reply }) =>
    answer(reply, () => listNetworkEvents(db, collects, query)),
  );
  registerRoute(app, consumers.list, ({ query }) => ({
    period: query.period,
    sources: listConsumers(db, collects, query.period),
  }));
  registerRoute(app, sources.set, ({ params, body, request, reply }) =>
    write(
      request,
      reply,
      () => params.id,
      () => {
        setDeviceSource(db, collects, Number(params.id), body);
        if (body.individual) onConsent(Number(params.id));
        return ok;
      },
    ),
  );
}
