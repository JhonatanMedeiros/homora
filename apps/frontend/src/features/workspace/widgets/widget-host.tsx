import { useContext, type ReactNode } from 'react';
import {
  WeatherSourceError,
  WidgetHostProvider,
  WidgetSourceError,
  type WeatherHost,
  type WidgetHost as Host,
  type WidgetSourceParams,
} from '@homora/widgets/ui';
import { weather, widgetSources } from '@homora/contracts';
import { tOr, useI18n } from '@/i18n';
import { ApiError, api } from '@/lib/api-client';
import {
  readAvailability,
  readCertificates,
  readConnectivity,
  readLatency,
  readMaintenance,
  readProbes,
  readProblems,
  readScopes,
  readServiceTargets,
  readSummary,
  readTargets,
} from './readings/index';
import { WidgetStatusFilterContext } from './widget-status-filter';

/**
 * A widget source answer. Integration and manifest sources are declared at run time and each widget
 * owns the shape of its own (ADR 0052), so the host hands the answer over as the widget declares it.
 */
const widgetData = <T,>(value: unknown) => value as T;

async function readWidgetSource<T = unknown>(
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
          readConnectivity,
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
