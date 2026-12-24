import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import type { EventBus } from '../../core/events.js';
import { createPersonWriter } from '../../core/person-writer.js';
import type { createAuth } from '../auth/index.js';
import type { MonitorView } from '../monitoring/index.js';
import type { Collects, ReadNetworkClients } from './devices/index.js';
import { registerDiagramRoutes } from './diagrams/index.js';
import { registerEnergyRoutes } from './energy/index.js';
import { registerIpamRoutes } from './network/index.js';
import { registerLifecycleRoutes } from './lifecycle.routes.js';
import { registerMonitorLinkRoutes, registerSuggestionRoutes } from './monitoring.routes.js';
import { registerPlaceRoutes } from './places/index.js';
import { registerNetworkPage } from './register-network-page.js';
import { registerRecordRoutes } from './records.routes.js';
import type { SuggestionConnections } from './source-readings.js';
import { registerTransferRoutes } from './transfer.routes.js';

export type InventoryModuleDependencies = {
  sqlite: DatabaseSync;
  auth: ReturnType<typeof createAuth>;
  audit: AuditLog;
  events: EventBus;
  connections: SuggestionConnections;
  /** Which kinds of connection report individual devices. */
  collectsDevices?: Collects;
  /** Reads them; called only for a connection with consent. */
  readNetworkClients?: ReadNetworkClients;
  /** The database came from a backup, so consent to collect is asked again. */
  restored?: boolean;
  monitorView: {
    list: (options: { audience: 'rest' }) => { monitors: Pick<MonitorView, 'id' | 'state'>[] };
  };
};

/** The physical inventory: records, places, addresses, energy and diagrams. */
export function registerInventoryModule(app: FastifyInstance, deps: InventoryModuleDependencies) {
  const { sqlite, auth, audit, monitorView } = deps;
  const writer = createPersonWriter(auth, audit);
  const states = () =>
    new Map(
      monitorView.list({ audience: 'rest' }).monitors.map((monitor) => [
        monitor.id,
        {
          status: monitor.state.status,
          stale: monitor.state.stale,
          checkedAt: monitor.state.lastAttempt,
        },
      ]),
    );
  registerRecordRoutes(app, sqlite, writer);
  registerLifecycleRoutes(app, sqlite, writer);
  registerPlaceRoutes(app, sqlite, writer);
  registerIpamRoutes(app, sqlite, writer);
  registerTransferRoutes(app, sqlite, writer);
  registerEnergyRoutes(app, sqlite, writer);
  registerDiagramRoutes(app, sqlite, writer, states);
  registerMonitorLinkRoutes(app, sqlite, writer, states);
  registerSuggestionRoutes(app, sqlite, writer, deps.connections, deps.events);
  registerNetworkPage(app, {
    db: sqlite,
    writer,
    states,
    events: deps.events,
    collects: deps.collectsDevices ?? (() => false),
    readClients: deps.readNetworkClients ?? (() => Promise.resolve(null)),
    restored: deps.restored ?? false,
  });
}
