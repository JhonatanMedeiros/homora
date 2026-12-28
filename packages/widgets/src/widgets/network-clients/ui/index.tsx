import { Users } from 'lucide-react';
import { Skeleton } from '@homora/ui/skeleton';
import { useWidgetHost, shownFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import { widgetNetworkClientsWidget } from '../definition.js';
import { readClientCounts } from '../logic.js';

function View({ config }: { config: unknown }) {
  const { t, connectionReading } = useWidgetHost();
  const shows = shownFields(config);
  if (!connectionReading || connectionReading.status === 'unconfigured')
    return <p className="text-sm text-muted-foreground">{t('netClients.preview')}</p>;
  if (connectionReading.status === 'loading')
    return (
      <div role="status" aria-label={t('netClients.loading')}>
        <Skeleton className="h-12 w-full" />
      </div>
    );
  const counts =
    connectionReading.status === 'ready' ? readClientCounts(connectionReading.data) : null;
  if (!counts)
    return (
      <p role="alert" className="text-sm">
        {t('netClients.error')}
      </p>
    );
  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      {connectionReading.status === 'ready' && connectionReading.stale && (
        <p className="text-muted-foreground">{t('netClients.stale')}</p>
      )}
      {counts.status === 'counted' ? (
        <dl className="grid grid-cols-3 gap-2">
          {(['total', 'wireless', 'wired'] as const)
            .filter((key) => shows(key))
            .map((key) => (
              <div key={key} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{t(`netClients.${key}`)}</dt>
                <dd className="font-mono text-xl tabular-nums">{counts[key]}</dd>
              </div>
            ))}
        </dl>
      ) : (
        <p>{t(`netClients.${counts.status}`)}</p>
      )}
    </div>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetNetworkClients',
  description: 'pageWidgets.widgetNetworkClientsDesc',
  category: 'monitoring',
  keywords: ['omada', 'wifi', 'clients', 'rede', 'clientes'],
  defaultConfig: widgetNetworkClientsWidget.defaultConfig,
  parse: widgetNetworkClientsWidget.parseConfig,
  View: ({ config }) => <View config={config} />,
  Editor: () => null,
  Gallery: () => <Users aria-hidden="true" />,
};
