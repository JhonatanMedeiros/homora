import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { createAuth } from '../auth/index.js';
import type { AlertRetentionPolicy } from './recovery/index.js';
import type { createAlertStores } from './alert-stores.js';
import { registerAlertRoutingRoutes } from './alert-routing.routes.js';
import { registerAlertDeliveryRoutes } from './alert-delivery.routes.js';
import { registerAlertGroupRoutes } from './alert-groups.routes.js';
import { registerAlertControlsRoutes } from './alert-controls.routes.js';
import { registerAlertTransferRoutes } from './alert-transfer.routes.js';

export function registerAlertManagementRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
  reconcile: () => void,
  retention: AlertRetentionPolicy,
  stores: ReturnType<typeof createAlertStores>,
) {
  registerAlertGroupRoutes(app, db);
  registerAlertRoutingRoutes(app, stores.routing, auth, db);
  registerAlertTransferRoutes(app, db, auth);
  registerAlertDeliveryRoutes(app, stores.delivery, db, retention, auth, reconcile);
  registerAlertControlsRoutes(app, stores.controls, auth, reconcile);
}
