import { createContext, useContext, type ReactNode } from 'react';
import {
  WeatherSourceError,
  WidgetHostProvider,
  WidgetSourceError,
  type WeatherHost,
  type WidgetHost as Host,
  type MonitoringQuery,
  type WidgetSourceParams,
} from '@homora/widgets/ui';
import { tOr, useI18n } from '@/i18n';
import type {
  MonitoringAvailability,
  MonitoringCertificates,
  MonitoringIncidents,
  MonitoringMaintenance,
} from '@homora/widgets';
import type {
  MonitoringAvailabilityQuery,
  MonitoringProblemsQuery,
  MonitoringMaintenanceQuery,
  MonitoringTargetOption,
} from '@homora/widgets/ui';
import {
  groups as groupRoutes,
  pages as pageRoutes,
  probes as probeRoutes,
  services as serviceRoutes,
  weather,
  widgetSources,
} from '@homora/contracts';
import { ApiError, api } from '@/lib/api-client';

/**
 * A widget source answer. Integration and manifest sources are declared at run time and each widget
 * owns the shape of its own (ADR 0052), so the host hands the answer over as the widget declares it.
 */
const widgetData = <T,>(value: unknown) => value as T;

const monitoring = widgetSources.monitoring;
/** A monitoring source that cannot be read reads as unavailable, whatever the cause. */
const sourceFailed = (): never => {
  throw new Error('Monitoring source failed');
};

function readSummary(groups: number[], pages: number[], signal: AbortSignal) {
  const query = new URLSearchParams();
  if (groups.length > 0) query.set('groups', groups.join(','));
  if (pages.length > 0) query.set('pages', pages.join(','));
  return api
    .request(monitoring.summary, { query: Object.fromEntries(query), signal })
    .catch(sourceFailed);
}
async function readScopes(signal: AbortSignal) {
  const [groups, pages] = await Promise.all([
    api.request(groupRoutes.list, { signal }),
    api.request(pageRoutes.list, { signal }),
  ]);
  return { groups, pages };
}

function readProbes(signal: AbortSignal) {
  return api.request(probeRoutes.list, { signal });
}

export function readIncidents(
  options: MonitoringQuery,
  signal: AbortSignal,
): Promise<MonitoringIncidents> {
  const query = new URLSearchParams({
    days: String(options.days),
    limit: String(options.limit),
    minimumMinutes: String(options.minimumMinutes),
  });
  if (options.groups.length > 0) query.set('groups', JSON.stringify(options.groups));
  if (options.pages.length > 0) query.set('pages', JSON.stringify(options.pages));
  return api
    .request(monitoring.incidents, { query: Object.fromEntries(query), signal })
    .catch(sourceFailed);
}

export function readMaintenance(
  query: MonitoringMaintenanceQuery,
  signal: AbortSignal,
): Promise<MonitoringMaintenance> {
  const params = new URLSearchParams({ days: String(query.days), limit: String(query.limit) });
  if (query.groups.length > 0) params.set('groups', JSON.stringify(query.groups));
  if (query.pages.length > 0) params.set('pages', JSON.stringify(query.pages));
  return api
    .request(monitoring.maintenance, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

export async function readProblems(query: MonitoringProblemsQuery, signal: AbortSignal) {
  const params = new URLSearchParams({
    limit: String(query.limit),
    includeDegraded: String(query.includeDegraded),
  });
  if (query.groups.length > 0 || query.pages.length > 0) {
    const scopes = await readScopes(signal);
    for (const key of ['groups', 'pages'] as const) {
      if (query[key].length === 0) continue;
      const ids = scopes[key]
        .filter((item) => query[key].includes(item.name))
        .map((item) => item.id);
      params.set(key, ids.length > 0 ? ids.join(',') : '0');
    }
  }
  return api
    .request(monitoring.problems, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

export function readAvailability(
  query: MonitoringAvailabilityQuery,
  signal: AbortSignal,
): Promise<MonitoringAvailability> {
  const params = new URLSearchParams({
    target: query.target,
    range: query.range,
  });
  return api
    .request(monitoring.availability, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

function readCertificates(
  query: { pages: string[]; groups: string[] },
  signal: AbortSignal,
): Promise<MonitoringCertificates> {
  const params = new URLSearchParams({
    limit: '5',
    pages: JSON.stringify(query.pages),
    groups: JSON.stringify(query.groups),
  });
  return api
    .request(monitoring.certificates, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

async function readTargets(signal: AbortSignal): Promise<MonitoringTargetOption[]> {
  const [services, probes] = await Promise.all([
    api.request(serviceRoutes.list, { signal }),
    api.request(probeRoutes.list, { signal }),
  ]);
  const seen = new Set<string>();
  const items: MonitoringTargetOption[] = [];
  for (const service of services) {
    if (!seen.has(service.name)) {
      seen.add(service.name);
      items.push({ name: service.name, isService: true });
    }
  }
  for (const probe of probes) {
    if (!seen.has(probe.name)) {
      seen.add(probe.name);
      items.push({ name: probe.name, isService: false });
    }
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

function readLatency(query: { target: string; range: string }, signal: AbortSignal) {
  return api.request(monitoring.latency, { query, signal }).catch(sourceFailed);
}
function readServiceTargets(signal: AbortSignal) {
  return api.request(monitoring.serviceTargets, { query: {}, signal }).catch(sourceFailed);
}

export async function readWidgetSource<T = unknown>(
  contract: string,
  params: WidgetSourceParams,
  signal: AbortSignal,
): Promise<T> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) query[key] = String(value);
  }
  try {
    return widgetData<T>(
      await api.request(widgetSources.read, { params: { contract }, query, signal }),
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 403)
      throw new WidgetSourceError('policy-blocked', 'Blocked by network policy');
    throw new WidgetSourceError('fetch-failed', 'Widget source failed');
  }
}

type FilterStatus = NonNullable<NonNullable<Host['monitoring']>['filterStatus']>;
export const WidgetStatusFilterContext = createContext<FilterStatus | undefined>(undefined);

function weatherError(error: unknown): WeatherSourceError {
  const body = error instanceof ApiError ? error.body : null;
  const code =
    typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
      ? body.error
      : '';
  if (code === 'weather-provider-not-configured') {
    return new WeatherSourceError('provider-not-configured', 'Weather provider not configured');
  }
  if (code === 'weather-provider-auth-failed') {
    return new WeatherSourceError('provider-auth-failed', 'Weather provider authentication failed');
  }
  if (code === 'weather-rate-limited' || (error instanceof ApiError && error.status === 429)) {
    return new WeatherSourceError('rate-limited', 'Weather provider rate limited');
  }
  return new WeatherSourceError('provider-unavailable', 'Weather provider unavailable');
}

/** Runs a weather call; any failure becomes the error the weather widget explains. */
const weatherCall = <T,>(request: Promise<T>) =>
  request.catch((error: unknown) => {
    throw weatherError(error);
  });

const weatherHost: WeatherHost = {
  read(query, signal) {
    const name = query.name?.trim();
    return weatherCall(
      api.request(weather.forecast, {
        query: {
          provider: query.provider,
          lat: query.latitude,
          lon: query.longitude,
          unit: query.unit,
          ...(name ? { name } : {}),
        },
        signal,
      }),
    );
  },
  listProviders(signal) {
    return weatherCall(api.request(weather.providers, { signal }));
  },
  geocode(query, signal) {
    return weatherCall(
      api.request(weather.geocode, {
        query: { provider: query.provider, q: query.query, limit: query.limit },
        signal,
      }),
    );
  },
  saveApiKey(provider, apiKey) {
    return weatherCall(api.request(weather.setKey, { params: { provider }, body: { apiKey } }));
  },
  async clearApiKey(provider) {
    await weatherCall(api.request(weather.clearKey, { params: { provider } }));
  },
};

export function WidgetHost({
  children,
  ...options
}: { children: ReactNode } & Partial<
  Pick<
    Host,
    | 'openMonitor'
    | 'groups'
    | 'pages'
    | 'wide'
    | 'incidentReading'
    | 'connectionReading'
    | 'connectionId'
  >
>) {
  const { locale } = useI18n();
  const filterStatus = useContext(WidgetStatusFilterContext);
  return (
    <WidgetHostProvider
      value={{
        locale,
        t: (key, params) => tOr(key, key, params),
        ...options,
        monitoring: {
          readSummary,
          readScopes,
          readProbes,
          readProblems,
          readMaintenance,
          readAvailability,
          readLatency,
          readServiceTargets,

          readCertificates,
          readTargets,
          filterStatus,
        },
        weather: weatherHost,
        readSource: readWidgetSource,
      }}
    >
      {children}
    </WidgetHostProvider>
  );
}
