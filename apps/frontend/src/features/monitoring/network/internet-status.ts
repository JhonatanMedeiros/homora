/**
 * What the public references say together. It is what Homora reached from where it runs, so it is
 * never a statement about the provider, and an old or held check counts for neither side.
 */
import { widgetSources } from '@homora/contracts';
import type { ConnectivityReference } from '@homora/widgets';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

export type InternetStatus = {
  /** `none` has no public reference; `unknown` has none with a current answer. */
  state: 'ok' | 'partial' | 'down' | 'unknown' | 'none';
  /** The latest current answer. */
  latest: ConnectivityReference | null;
  answering: number;
  measured: number;
};

const ANSWERS = new Set(['ok', 'degraded']);

export function internetStatus(items: readonly ConnectivityReference[]): InternetStatus {
  const external = items.filter((item) => item.kind === 'public');
  const current = external.filter(
    (item) => !item.stale && (ANSWERS.has(item.state) || item.state === 'down'),
  );
  const answering = current.filter((item) => ANSWERS.has(item.state)).length;
  const measured = current.length;
  const state = external.length === 0 ? 'none' : measured === 0 ? 'unknown' : null;
  return {
    state: state ?? (answering === measured ? 'ok' : answering === 0 ? 'down' : 'partial'),
    latest: [...current].sort((a, b) => (b.lastAttempt ?? 0) - (a.lastAttempt ?? 0))[0] ?? null,
    answering,
    measured,
  };
}

export const internetStateText = (state: InternetStatus['state']) => t(`network.internet.${state}`);

export function useInternetStatus() {
  const { data, isError } = useApiQuery(widgetSources.monitoring.connectivity, undefined, {
    refetchInterval: 60_000,
  });
  return { status: data && internetStatus(data.items), isError };
}
