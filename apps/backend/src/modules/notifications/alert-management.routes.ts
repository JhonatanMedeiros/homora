import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { createAuth } from '../auth/index.js';
import type { AlertRetentionPolicy } from './recovery/index.js';
import type { createAlertStores } from './state/index.js';
import { registerAlertRoutingRoutes } from './routing/index.js';
import { registerAlertDeliveryRoutes, registerAlertGroupRoutes } from './delivery/index.js';
import { registerAlertControlsRoutes } from './controls/index.js';
import { registerAlertTransferRoutes } from './transfer/index.js';

export function registerAlertManagementRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
  reconcile: () => void,
  retention: AlertRetentionPolicy,
  stores: ReturnType<typeof createAlertStores>,
) {
  registerAlertGroupRoutes(app, db);
  registerAlertRoutingRoutes(app, stores.routing, auth);
  registerAlertTransferRoutes(app, db, auth);
  registerAlertDeliveryRoutes(app, stores.delivery, db, retention, auth, reconcile);
  registerAlertControlsRoutes(app, stores.controls, auth, reconcile);
}
