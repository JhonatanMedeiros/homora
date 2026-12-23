import type { FastifyInstance } from 'fastify';
import type { Log } from '../../core/logger.js';
import { createDeviceStore } from './credentials.js';
import { createDeviceReaders, type DeviceReaderSources } from './device-readers.js';
import { registerDeviceRoutes } from './devices.routes.js';
import { createDeviceHosts } from './hosts.js';
import { createDeviceReviewStore } from './review-credentials.js';
import { registerReviewCredentialRoutes } from './review-credentials.routes.js';

type DeviceRoutes = Parameters<typeof registerDeviceRoutes>;

export type DevicesModuleDependencies = DeviceReaderSources & {
  auth: DeviceRoutes[3];
  audit: DeviceRoutes[4];
  log: Log;
  hostSources: Parameters<typeof createDeviceHosts>[0];
};

/** What the phone and watch apps read, behind device tokens. */
export function registerDevicesModule(app: FastifyInstance, deps: DevicesModuleDependencies) {
  const deviceHosts = createDeviceHosts(deps.hostSources, deps.log);
  registerDeviceRoutes(
    app,
    createDeviceStore(deps.sqlite),
    createDeviceReaders(deps, deviceHosts),
    deps.auth,
    deps.audit,
  );
  registerReviewCredentialRoutes(app, createDeviceReviewStore(deps.sqlite), deps.auth, deps.audit);
}
