/** Everything network devices need from a running application. */
import type { FastifyInstance } from 'fastify';
import type { EventBus } from '../../../core/events.js';
import { createNetworkCollector, type ReadNetworkClients } from './collector.js';
import { withdrawAllConsent, resetDeviceSource } from './device-sources.js';
import { registerDeviceRoutes, type DeviceRouteDependencies } from './devices.routes.js';
import { purgeSightings } from './sightings.js';

type Dependencies = Omit<DeviceRouteDependencies, 'onConsent'> & {
  events: EventBus;
  /** Reads the individual clients of a connection; only ever called with its consent. */
  readClients: ReadNetworkClients;
  /** The database came from a backup, so consent to collect is asked again. */
  restored: boolean;
};

export function registerDevices(
  app: FastifyInstance,
  { events, restored, readClients, ...deps }: Dependencies,
) {
  const { db } = deps;
  const collector = createNetworkCollector({
    db,
    read: readClients,
    // The connection and a fixed reason only: nothing a source said reaches the log.
    onFailure: (connectionId, reason) =>
      app.log.warn({ connection: connectionId, reason }, 'network client collection failed'),
  });
  registerDeviceRoutes(app, {
    ...deps,
    onConsent: (connectionId) => void collector.collect(connectionId),
  });
  if (restored) withdrawAllConsent(db);
  app.addHook('onReady', () => {
    collector.start();
    return Promise.resolve();
  });
  app.addHook('onClose', () => collector.stop());
  events.subscribe('connection.changed', ({ connectionId }) => resetDeviceSource(db, connectionId));
  // Retention holds even when nobody opens the screen and no collector runs.
  purgeSightings(db);
  const purge = setInterval(() => purgeSightings(db), 60 * 60_000);
  purge.unref();
  app.addHook('onClose', () => clearInterval(purge));
}
