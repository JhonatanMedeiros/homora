/** Consent per connection, and the way to erase what was collected. Records are never touched. */
import { CheckboxLabel } from '@/components/checkbox-label';
import { useId, useState } from 'react';
import { networkSourceRoutes, type DeviceSource } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { Section } from '../section';
import { useInventoryAction } from '../use-inventory';
import { CollectionStatus } from './collection-status';

function useSourceChange(source: DeviceSource) {
  return useInventoryAction((body: { individual: boolean; erase: boolean }) =>
    api.request(networkSourceRoutes.set, {
      params: { id: String(source.connectionId) },
      body,
    }),
  );
}

export function Consent({ source }: { source: DeviceSource }) {
  const change = useSourceChange(source);
  const [erase, setErase] = useState(false);
  const id = useId();
  const on = source.individual;
  if (!on && !source.collects) return <p className="text-sm">{t('netdev.sourceUnsupported')}</p>;
  // One button per source, on screens that list several.
  const named = t(on ? 'netdev.turnOffNamed' : 'netdev.turnOnNamed', { name: source.name });
  return (
    <ConfirmDialog
      trigger={t(on ? 'netdev.turnOff' : 'netdev.turnOn')}
      triggerLabel={named}
      confirmLabel={named}
      title={t(on ? 'netdev.turnOffTitle' : 'netdev.turnOnTitle', { name: source.name })}
      description={t(on ? 'netdev.turnOffHint' : 'netdev.turnOnHint')}
      confirm={t(on ? 'netdev.turnOff' : 'netdev.turnOn')}
      action={{
        mutate: (done) =>
          change.mutate({ individual: !on, erase: on && erase }, { onSuccess: done }),
        isPending: change.isPending,
        error: change.error,
        reset: () => {
          setErase(false);
          change.reset();
        },
      }}
    >
      {on ? (
        <CheckboxLabel id={id} checked={erase} onChange={setErase}>
          {t('netdev.alsoErase')}
        </CheckboxLabel>
      ) : null}
    </ConfirmDialog>
  );
}

function Erase({ source }: { source: DeviceSource }) {
  const change = useSourceChange(source);
  return (
    <ConfirmDialog
      destructive
      trigger={t('netdev.eraseSource')}
      triggerLabel={t('netdev.eraseSourceNamed', { name: source.name })}
      confirmLabel={t('netdev.eraseNamed', { name: source.name })}
      title={t('netdev.eraseSourceTitle', { name: source.name })}
      description={t('netdev.eraseSourceHint')}
      confirm={t('netdev.erase')}
      action={{
        mutate: (done) =>
          change.mutate({ individual: source.individual, erase: true }, { onSuccess: done }),
        isPending: change.isPending,
        error: change.error,
        reset: change.reset,
      }}
    />
  );
}

export function SourcesPanel({ sources }: { sources: readonly DeviceSource[] }) {
  return (
    <Section title={t('netdev.sources')}>
      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('netdev.noSources')}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {sources.map((source) => (
            <li
              key={source.connectionId}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <div className="min-w-0">
                <h3 className="font-medium break-words">{source.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {[
                    t(source.individual ? 'netdev.sourceOn' : 'netdev.sourceOff'),
                    t('netdev.records', { count: source.records }),
                  ].join(' · ')}
                </p>
                {source.individual && source.collects ? (
                  <CollectionStatus collection={source.collection} />
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Consent source={source} />
                {source.records > 0 ? <Erase source={source} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
