import { z } from 'zod';
import type { monitoringSources } from '@homora/widgets';
import { defineRoute } from './route.js';
import { monitoringSourceSchemas } from './widget-monitoring-sources.js';

/** Each source checks its own query string. A repeated parameter is not one a source reads. */
const sourceQuery = z.record(z.string(), z.string());

type MonitoringKind = keyof typeof monitoringSources;
const monitoringRoute = <K extends MonitoringKind>(kind: K) =>
  defineRoute({
    method: 'GET',
    path: `/api/widget-sources/monitoring/${kind}`,
    access: 'session',
    query: sourceQuery,
    invalid: 'invalid-query',
    response: monitoringSourceSchemas[kind],
  });

export const widgetSources = {
  /**
   * A widget source by contract name. Integrations and manifests declare their sources at run
   * time, so the answer has the shape the source declares and the widget that reads it checks it.
   */
  read: defineRoute({
    method: 'GET',
    path: '/api/widget-sources/:contract',
    access: 'session',
    params: z.strictObject({ contract: z.string() }),
    query: sourceQuery,
    invalid: 'invalid-query',
    response: z.unknown(),
  }),
  /** The monitoring sources local widgets read, one route and one answer per kind. */
  monitoring: {
    summary: monitoringRoute('summary'),
    problems: monitoringRoute('problems'),
    incidents: monitoringRoute('incidents'),
    availability: monitoringRoute('availability'),
    latency: monitoringRoute('latency'),
    serviceTargets: monitoringRoute('serviceTargets'),
    certificates: monitoringRoute('certificates'),
    maintenance: monitoringRoute('maintenance'),
    connectivity: monitoringRoute('connectivity'),
  } satisfies Record<MonitoringKind, unknown>,
};
