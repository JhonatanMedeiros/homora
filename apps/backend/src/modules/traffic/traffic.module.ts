/** Recorded interface traffic of network sources. */
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import type { EventBus } from '../../core/events.js';
import { createPersonWriter } from '../../core/person-writer.js';
import type { createAuth } from '../auth/index.js';
import { createTrafficCollector, type ReadNetworkCounters } from './traffic-collector.js';
import { registerTrafficRoutes } from './traffic.routes.js';
import { breakPairing, type CollectsTraffic } from './traffic-sources.js';

export type TrafficModuleDependencies = {
  sqlite: DatabaseSync;
  auth: ReturnType<typeof createAuth>;
  audit: AuditLog;
  events: EventBus;
  /** Which kinds of connection report interface counters. */
  collectsTraffic: CollectsTraffic;
  /** Reads them; called only for a connection being recorded. */
  readNetworkCounters: ReadNetworkCounters;
};

export function registerTrafficModule(app: FastifyInstance, deps: TrafficModuleDependencies) {
  const { sqlite: db, auth, audit, events } = deps;
  const collector = createTrafficCollector({
    db,
    read: deps.readNetworkCounters,
    // The connection and a fixed reason only: nothing a source said reaches the log.
    onFailure: (connectionId, reason) =>
      app.log.warn({ connection: connectionId, reason }, 'network traffic collection failed'),
  });
  registerTrafficRoutes(app, {
    db,
    writer: createPersonWriter(auth, audit),
    collects: deps.collectsTraffic,
    onRecording: (connectionId) => void collector.collect(connectionId),
  });
  // An edited connection may point somewhere else: nothing is compared across the change.
  events.subscribe('connection.changed', ({ connectionId }) => breakPairing(db, connectionId));
  app.addHook('onReady', () => {
    collector.start();
    return Promise.resolve();
  });
  app.addHook('onClose', () => collector.stop());
}
