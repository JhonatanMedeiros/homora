/**
 * Every client that states a signal, placed on one scale. Columns keep them from covering one
 * another; the table says each value.
 */
import { networkWifiRoutes, type WifiSource } from '@homora/contracts';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { sourcePollMs } from '../devices/index';
import { Loaded } from '../section';
import type { Heard } from './signal-scale';
import { SignalScaleView } from './signal-scale-view';
import { SignalValues } from './signal-values';

/** Only a current reading places a client; an old one says nothing about its signal now. */
function Body({ sources }: { sources: readonly WifiSource[] }) {
  const current = sources.filter((source) => source.collection?.current);
  const clients = current
    .flatMap((source) => source.clients)
    .filter((client): client is Heard => client.signalDbm !== null);
  const old = sources.some((source) => source.collection && !source.collection.current);
  if (clients.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        {t(old ? 'netdash.old' : 'netdash.signal.none')}
      </p>
    );
  const weak = clients.filter((client) => client.signalDbm <= WEAK_SIGNAL_DBM).length;
  return (
    <>
      <p className="m-0 text-xs text-muted-foreground">
        {[
          t('netdash.signal.weakCount', { count: weak, limit: WEAK_SIGNAL_DBM }),
          old ? t('netdash.old') : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <SignalScaleView clients={clients} />
      <SignalValues clients={clients} />
    </>
  );
}

export function SignalRuler() {
  const wifi = useApiQuery(networkWifiRoutes.list, undefined, { refetchInterval: sourcePollMs });
  // Without a source that collects clients there is nothing to say here; Wi-Fi explains it.
  if (wifi.data && !wifi.data.sources.some((source) => source.collection?.reading)) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('netdash.signal')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        {wifi.data && wifi.isError ? (
          <p role="alert" className="text-sm">
            {t('netdash.stale')}
          </p>
        ) : null}
        <Loaded query={wifi} failure={t('netwifi.loadError')}>
          {({ sources }) => <Body sources={sources} />}
        </Loaded>
      </CardContent>
    </Card>
  );
}
