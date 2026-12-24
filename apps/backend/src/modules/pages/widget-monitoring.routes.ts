import type { FastifyInstance, FastifyReply } from 'fastify';
import { monitoringSourceSchemas, widgetSources } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import { z } from 'zod';
import { availabilityRanges } from '@homora/widgets';
import { heartbeatMonitorRoster } from '../monitoring/index.js';
import {
  createWidgetMonitoring,
  type MonitoringSourceKind,
  type WidgetMonitoringDependencies as Dependencies,
} from './widget-monitoring/index.js';

const querySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
    days: z.coerce.number().int().min(1).max(30).default(7),
    groups: z.string().max(12000).optional(),
    pages: z.string().max(12000).optional(),
    minimumMinutes: z.coerce.number().int().min(0).max(43200).default(0),
    includeDegraded: z.enum(['true', 'false']).default('true'),
    target: z.string().trim().min(1).max(200).optional(),
    range: z.enum(availabilityRanges).default('24h'),
  })
  .strict();

const nameListSchema = z
  .array(
    z
      .string()
      .min(1)
      .max(100)
      .refine((name) => name.trim() === name),
  )
  .max(100)
  .refine((names) => new Set(names).size === names.length);

/** A JSON list of group or page names; null when the parameter is not one. */
function parseNames(value: string | undefined): string[] | null {
  if (!value) return [];
  try {
    return nameListSchema.safeParse(JSON.parse(value)).data ?? null;
  } catch {
    return null;
  }
}

type ParsedQuery = z.infer<typeof querySchema>;

/** Sources filtered by ids: numeric lists, and no minimum duration. */
const byIds = ({ groups, pages, minimumMinutes }: ParsedQuery) =>
  !minimumMinutes &&
  [groups, pages].every(
    (value) => value === undefined || (/^\d+(,\d+)*$/.test(value) && value.length <= 1000),
  );
/** Sources about one monitor: a target and no other scope. */
const oneTarget = ({ target, groups, pages, minimumMinutes }: ParsedQuery) =>
  Boolean(target) && !groups && !pages && !minimumMinutes;

type SourceRule = {
  /** Whether groups and pages are given as JSON lists of names. */
  named?: boolean;
  defaultLimit?: number;
  /** Whether the source is about one monitor, named by `target`. */
  targeted?: boolean;
  accepts?: (query: ParsedQuery) => boolean;
};

const rules: Record<MonitoringSourceKind, SourceRule> = {
  serviceTargets: {},
  connectivity: {
    accepts: ({ groups, pages, minimumMinutes }) => !groups && !pages && !minimumMinutes,
  },
  summary: { accepts: byIds },
  problems: { accepts: byIds },
  incidents: { named: true },
  certificates: { named: true },
  maintenance: {
    named: true,
    defaultLimit: 5,
    accepts: ({ days, limit, minimumMinutes }) =>
      [1, 7, 30].includes(days) && limit <= 10 && !minimumMinutes,
  },
  availability: { targeted: true, accepts: oneTarget },
  latency: {
    targeted: true,
    accepts: (query) => oneTarget(query) && /^[0-9a-f]{32}$/.test(query.target!),
  },
};

/** Supplies the passive monitor roster to the existing monitoring widget sources. */
export const heartbeatRosterForWidgets = (db: Dependencies['db']) => () =>
  heartbeatMonitorRoster(db);

export function registerWidgetMonitoringRoutes(
  app: FastifyInstance,
  db: Dependencies['db'],
  source: Dependencies['source'],
  monitor: Dependencies['monitor'],
  incidents: Dependencies['incidents'],
  measurement: Dependencies['measurement'],
  degradedSince?: Dependencies['degradedSince'],
  caHash?: Dependencies['caHash'],
  observations?: Dependencies['observations'],
  heartbeatRoster?: Dependencies['heartbeatRoster'],
) {
  const sources = createWidgetMonitoring({
    db,
    source,
    monitor,
    incidents,
    measurement,
    degradedSince,
    caHash,
    observations,
    heartbeatRoster,
  });
  /** Checks the query against the source's rules, then reads it as its schema declares. */
  const answer =
    <S extends z.ZodType>(kind: MonitoringSourceKind, schema: S) =>
    ({ query: raw, reply }: { query: Record<string, string>; reply: FastifyReply }) => {
      const invalid = () => reply.code(400).send(errorBody('invalid-query'));
      const rule = rules[kind];
      const query = querySchema.safeParse(raw);
      if (!query.success) return invalid();
      const parsed: ParsedQuery = {
        ...query.data,
        limit:
          raw.limit === undefined && rule.defaultLimit !== undefined
            ? rule.defaultLimit
            : query.data.limit,
      };
      const { days, groups, pages, minimumMinutes, includeDegraded, target, range, limit } = parsed;
      const groupNames = rule.named ? parseNames(groups) : [];
      const pageNames = rule.named ? parseNames(pages) : [];
      if (!groupNames || !pageNames) return invalid();
      if (target !== undefined && !rule.targeted) return invalid();
      if (rule.accepts && !rule.accepts(parsed)) return invalid();
      const value = sources.read(kind, {
        limit,
        days,
        groups,
        pages,
        groupNames,
        pageNames,
        minimumMinutes,
        includeDegraded: includeDegraded === 'true',
        target,
        range,
      });
      return value === null
        ? reply.code(503).send(errorBody('internal-error'))
        : schema.parse(value);
    };
  const routes = widgetSources.monitoring;
  const schemas = monitoringSourceSchemas;
  registerRoute(app, routes.summary, answer('summary', schemas.summary));
  registerRoute(app, routes.problems, answer('problems', schemas.problems));
  registerRoute(app, routes.incidents, answer('incidents', schemas.incidents));
  registerRoute(app, routes.availability, answer('availability', schemas.availability));
  registerRoute(app, routes.latency, answer('latency', schemas.latency));
  registerRoute(app, routes.serviceTargets, answer('serviceTargets', schemas.serviceTargets));
  registerRoute(app, routes.certificates, answer('certificates', schemas.certificates));
  registerRoute(app, routes.maintenance, answer('maintenance', schemas.maintenance));
  registerRoute(app, routes.connectivity, answer('connectivity', schemas.connectivity));
}
