/** Everything network devices need from a running application. */
import type { FastifyInstance } from 'fastify';
import type { EventBus } from '../../../core/events.js';
import { withdrawAllConsent, resetDeviceSource } from './device-sources.js';
import { registerDeviceRoutes, type DeviceRouteDependencies } from './devices.routes.js';
import { purgeSightings } from './sightings.js';

type Dependencies = DeviceRouteDependencies & {
  events: EventBus;
  /** The database came from a backup, so consent to collect is asked again. */
  restored: boolean;
};

export function registerDevices(app: FastifyInstance, { events, restored, ...deps }: Dependencies) {
  const { db } = deps;
  registerDeviceRoutes(app, deps);
  if (restored) withdrawAllConsent(db);
  events.subscribe('connection.changed', ({ connectionId }) => resetDeviceSource(db, connectionId));
  // Retention holds even when nobody opens the screen and no collector runs.
  purgeSightings(db);
  const purge = setInterval(() => purgeSightings(db), 60 * 60_000);
  purge.unref();
  app.addHook('onClose', () => clearInterval(purge));
}
