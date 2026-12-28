import { createDateTime, type DateTime } from '@homora/utils';

export { shownFields } from '../fields.js';
/** For a part of a widget drawn without a configuration. */
export const showAllFields = () => true;
import type {
  AvailabilityRange,
  MonitoringAvailability,
  MonitoringCertificates,
  MonitoringConnectivity,
  MonitoringIncidents,
  MonitoringMaintenance,
  MonitoringSummary,
  MonitoringProblems,
  MonitoringLatency,
} from '../monitoring.js';
import type {
  WeatherGeocodeResponse,
  WeatherObservation,
  WeatherProviderId,
  WeatherProviderSummary,
  WeatherUnit,
} from '../weather.js';
import { createContext, useContext, type ReactNode, useMemo } from 'react';

export type MonitoringQuery = {
  days: number;
  limit: number;
  minimumMinutes: number;
  groups: string[];
  pages: string[];
};
export type MonitoringReading =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: MonitoringIncidents; stale: boolean };
export type MonitoringProblemsQuery = {
  limit: number;
  pages: string[];
  groups: string[];
  includeDegraded: boolean;
};
export type MonitoringProblemsReading =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: MonitoringProblems; stale: boolean; now: number };
export type MonitoringMaintenanceQuery = {
  days: 1 | 7 | 30;
  limit: number;
  pages: string[];
  groups: string[];
};
export type MonitoringAvailabilityQuery = {
  target: string;
  range: AvailabilityRange;
};
export type MonitoringTargetOption = {
  name: string;
  isService: boolean;
  isHeartbeat?: boolean;
};
export type WidgetScopeOptions = {
  pages: string[];
  groups: string[];
  error: boolean;
  loading: boolean;
};

export type FeedQuery = {
  feedUrl: string;
  limit: number;
  allowPrivateNetwork: boolean;
};

export type FeedEntry = {
  id: string;
  title: string;
  link: string | null;
  publishedAt: number | null;
};

export type FeedData = {
  feedTitle: string | null;
  entries: FeedEntry[];
  fetchedAt: number;
  stale: boolean;
};

export type WidgetSourceErrorCode = 'policy-blocked' | 'fetch-failed';

export class WidgetSourceError extends Error {
  code: WidgetSourceErrorCode;
  constructor(code: WidgetSourceErrorCode, message: string) {
    super(message);
    this.name = 'WidgetSourceError';
    this.code = code;
  }
}

export const FeedSourceError = WidgetSourceError;

export type WeatherErrorCode =
  | 'provider-not-configured'
  | 'provider-auth-failed'
  | 'rate-limited'
  | 'provider-unavailable';

export class WeatherSourceError extends Error {
  code: WeatherErrorCode;
  constructor(code: WeatherErrorCode, message: string) {
    super(message);
    this.name = 'WeatherSourceError';
    this.code = code;
  }
}

export type WeatherHost = {
  read: (
    query: {
      provider: WeatherProviderId;
      latitude: number;
      longitude: number;
      unit: WeatherUnit;
      name?: string;
    },
    signal: AbortSignal,
  ) => Promise<WeatherObservation>;
  listProviders: (signal: AbortSignal) => Promise<WeatherProviderSummary[]>;
  geocode: (
    query: { provider: WeatherProviderId; query: string; limit?: number },
    signal: AbortSignal,
  ) => Promise<WeatherGeocodeResponse>;
  saveApiKey?: (provider: WeatherProviderId, apiKey: string) => Promise<WeatherProviderSummary>;
  clearApiKey?: (provider: WeatherProviderId) => Promise<void>;
};

export type WidgetSourceParams = Record<string, string | number | boolean | undefined>;

export type WidgetHost = {
  monitoring?: {
    readLatency?: (
      query: { target: string; range: AvailabilityRange },
      signal: AbortSignal,
    ) => Promise<MonitoringLatency>;
    readServiceTargets?: (signal: AbortSignal) => Promise<{ target: string; name: string }[]>;

    readConnectivity?: (signal: AbortSignal) => Promise<MonitoringConnectivity>;
    readCertificates?: (
      query: { pages: string[]; groups: string[] },
      signal: AbortSignal,
    ) => Promise<MonitoringCertificates>;
    readMaintenance?: (
      query: MonitoringMaintenanceQuery,
      signal: AbortSignal,
    ) => Promise<MonitoringMaintenance>;
    readProblems?: (
      query: MonitoringProblemsQuery,
      signal: AbortSignal,
    ) => Promise<MonitoringProblems>;
    readAvailability?: (
      query: MonitoringAvailabilityQuery,
      signal: AbortSignal,
    ) => Promise<MonitoringAvailability>;
    readTargets?: (signal: AbortSignal) => Promise<MonitoringTargetOption[]>;
    readSummary: (
      groups: number[],
      pages: number[],
      signal: AbortSignal,
    ) => Promise<MonitoringSummary>;
    readScopes: (
      signal: AbortSignal,
    ) => Promise<{ groups: { id: number; name: string }[]; pages: { id: number; name: string }[] }>;
    filterStatus?: (state: 'ok' | 'down' | 'degraded' | 'maintenance' | 'unmeasured') => void;
    readProbes?: (signal: AbortSignal) => Promise<{ name: string }[]>;
  };
  weather?: WeatherHost;
  readSource?: <T = unknown>(
    contract: string,
    params: WidgetSourceParams,
    signal: AbortSignal,
  ) => Promise<T>;
  readFeed?: (query: FeedQuery, signal: AbortSignal) => Promise<FeedData>;

  connectionReading?:
    | { status: 'loading' | 'error' | 'unconfigured' | 'invalid' }
    | { status: 'ready'; data: unknown; stale: boolean };
  connectionId?: number | null;
  locale: string;
  /** Formats every date and time, with the person's date preferences applied. */
  dates: DateTime;
  incidentReading?: MonitoringReading;
  openMonitor?: (id: number, hasService: boolean, isHeartbeat?: boolean) => void;
  groups?: { name: string; pageId: number | null }[];
  pages?: { id: number; name: string }[];
  wide?: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
};
const HostContext = createContext<WidgetHost | null>(null);
export function WidgetHostProvider({
  value,
  children,
}: {
  /** Without `dates`, the host formats by its locale alone. */
  value: Omit<WidgetHost, 'dates'> & { dates?: DateTime };
  children: ReactNode;
}) {
  const host = useMemo(
    () => ({ ...value, dates: value.dates ?? createDateTime(value.locale) }),
    [value],
  );
  return <HostContext.Provider value={host}>{children}</HostContext.Provider>;
}
export function useWidgetHost(): WidgetHost {
  const host = useContext(HostContext);
  if (!host) throw new Error('WidgetHostProvider is missing');
  return host;
}

export type { WidgetCategory, WidgetUI } from './types.js';
