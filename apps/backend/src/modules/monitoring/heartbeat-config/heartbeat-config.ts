import type { DatabaseSync } from 'node:sqlite';
import type { HeartbeatInput } from '@homora/contracts';
import { heartbeatTransaction } from './heartbeat-transaction.js';
import { resolveHeartbeatIncident } from '../heartbeat-ingestion/index.js';
import { previewHeartbeat } from './heartbeat-config-schedule.js';
import { heartbeatLinks } from '../heartbeat-views/index.js';
import {
  exportHeartbeats,
  getHeartbeat,
  heartbeatHistory,
  listHeartbeats,
} from './heartbeat-config-read.js';
import { createHeartbeat, updateHeartbeat } from './heartbeat-config-write.js';
import {
  enableHeartbeat,
  removeHeartbeat,
  rotateHeartbeatToken,
} from './heartbeat-config-lifecycle.js';

export { InvalidHeartbeatSchedule } from '../heartbeat-scheduling/index.js';
export { HeartbeatCredentialMissing } from './heartbeat-config-lifecycle.js';

/** Administrator-only configuration. Tokens are returned only by create and rotate. */
export function createHeartbeatConfig(db: DatabaseSync, clock: () => number = Date.now) {
  return {
    export: () => exportHeartbeats(db),
    preview: (schedule: HeartbeatInput['schedule'], toleranceMs: number) =>
      previewHeartbeat(schedule, toleranceMs, clock()),
    list: () => listHeartbeats(db),
    links: () => heartbeatLinks(db, clock()),
    get: (id: number) => getHeartbeat(db, id),
    create: (input: HeartbeatInput) => createHeartbeat(db, input, clock),
    update: (id: number, input: HeartbeatInput) => updateHeartbeat(db, id, input, clock),
    enable: (id: number, enabled: boolean) => enableHeartbeat(db, id, enabled, clock),
    rotate: (id: number) => rotateHeartbeatToken(db, id),
    remove: (id: number) => removeHeartbeat(db, id),
    resolve(id: number, actor: string, audit: () => void = () => {}) {
      return heartbeatTransaction(db, () => {
        const resolved = resolveHeartbeatIncident(db, id, actor, clock());
        if (resolved) audit();
        return resolved;
      });
    },
    history: (id: number, before?: number) => heartbeatHistory(db, id, before),
  };
}
