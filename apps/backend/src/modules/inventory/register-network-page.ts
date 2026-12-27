/** What the Network page reads: devices, how they are joined and what a failure touches. */
import type { FastifyInstance } from 'fastify';
import { registerDevices } from './devices/index.js';
import { registerGuideRoutes } from './guide/index.js';
import { registerHouseRoutes } from './house/index.js';
import { registerImpactRoutes } from './impact/index.js';
import { registerTopologyRoutes } from './topology/index.js';

type Dependencies = Parameters<typeof registerDevices>[1];

export function registerNetworkPage(app: FastifyInstance, deps: Dependencies) {
  registerTopologyRoutes(app, deps);
  registerImpactRoutes(app, deps);
  registerDevices(app, deps);
  registerHouseRoutes(app, deps);
  registerGuideRoutes(app, deps);
}
