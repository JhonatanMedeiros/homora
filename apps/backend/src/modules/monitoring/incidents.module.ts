import type { FastifyInstance } from 'fastify';
import type { EventBus } from '../../core/events.js';
import { registerIncidentInvestigationRoutes } from './incident-investigation.routes.js';
import { registerIncidentUpdateRoutes } from './incident-updates.routes.js';
import { createIncidentUpdateStore } from './incident-updates.js';
import { registerServiceIncidentRoutes } from './incidents.routes.js';

type IncidentRoutes = Parameters<typeof registerServiceIncidentRoutes>;

export type IncidentsModuleDependencies = {
  sqlite: Parameters<typeof createIncidentUpdateStore>[0];
  auth: IncidentRoutes[4];
  audit: IncidentRoutes[5];
  events: EventBus;
  incidents: IncidentRoutes[1];
  observations: IncidentRoutes[2];
  measurement: IncidentRoutes[3];
};

/** Incidents, the updates people write on them, and their investigation. */
export function registerIncidentRoutes(app: FastifyInstance, deps: IncidentsModuleDependencies) {
  const { sqlite, auth, audit, events } = deps;
  registerServiceIncidentRoutes(
    app,
    deps.incidents,
    deps.observations,
    deps.measurement,
    auth,
    audit,
  );
  registerIncidentUpdateRoutes(app, createIncidentUpdateStore(sqlite), auth, audit, (write) => {
    events.publish(
      'monitor.changed',
      write.kind === 'changed' ? {} : { serviceId: write.incident.serviceId },
    );
    if (write.kind !== 'changed')
      events.publish('incident.reported', {
        kind: write.kind === 'reported' ? 'reported' : 'reported-resolved',
        incident: write.incident,
        update: write.update,
      });
  });
  registerIncidentInvestigationRoutes(app, sqlite);
}
