/** What the Network page reads from the inventory: devices, and how they are joined. */
import type { FastifyInstance } from 'fastify';
import { registerDevices } from './devices/index.js';
import { registerTopologyRoutes } from './topology/index.js';

type Dependencies = Parameters<typeof registerDevices>[1];

export function registerNetworkPage(app: FastifyInstance, deps: Dependencies) {
  registerTopologyRoutes(app, deps);
  registerDevices(app, deps);
}
