import type { DatabaseSync } from 'node:sqlite';
import { createAlertRoutingStore } from './alert-routing-store.js';
import { createAlertDeliveryHistory } from './alert-delivery-history.js';
import { createAlertControlsStore } from './alert-controls-store.js';

export function createAlertStores(db: DatabaseSync) {
  return {
    routing: createAlertRoutingStore(db),
    delivery: createAlertDeliveryHistory(db),
    controls: createAlertControlsStore(db),
  };
}
export { describeAlertRestorePause, resolveAlertRestorePause } from './alert-restore.js';
