import type { DatabaseSync } from 'node:sqlite';
import { createAlertRoutingStore } from '../routing/index.js';
import { createAlertDeliveryHistory } from '../delivery/index.js';
import { createAlertControlsStore } from '../controls/index.js';

export function createAlertStores(db: DatabaseSync) {
  return {
    routing: createAlertRoutingStore(db),
    delivery: createAlertDeliveryHistory(db),
    controls: createAlertControlsStore(db),
  };
}
export { describeAlertRestorePause, resolveAlertRestorePause } from '../recovery/index.js';
