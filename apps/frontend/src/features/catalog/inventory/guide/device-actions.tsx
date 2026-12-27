import type { DeviceSighting, DeviceSource } from '@homora/contracts';
import { t } from '@/i18n';
import { CollectionStatus, Consent, DeviceDialog, ReadingFacts } from '../devices/index';

/** Asks for each source's consent, or registers by hand when there is no source. */
export function DevicesAction({
  sources,
  done,
}: {
  sources: readonly DeviceSource[];
  done: boolean;
}) {
  if (sources.length === 0)
    return (
      <div>
        <DeviceDialog trigger={t('netdev.add')} variant={done ? 'outline' : 'default'} />
      </div>
    );
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {sources.map((source) => (
        <li
          key={source.connectionId}
          className="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <div className="min-w-0">
            <p className="m-0 font-medium break-words">{source.name}</p>
            <p className="m-0 text-sm text-muted-foreground">
              {t(source.individual ? 'netdev.sourceOn' : 'netdev.sourceOff')}
            </p>
            {source.individual ? <CollectionStatus collection={source.collection} /> : null}
          </div>
          <Consent source={source} />
        </li>
      ))}
    </ul>
  );
}

/** Enough to learn how it is done; the rest wait in Devices. */
const SHOWN = 3;

/** One connected now, and with a name to recognize, is the easiest to start from. */
const rank = (item: DeviceSighting) => Number(item.presence) * 2 + Number(item.hostname !== null);

export function NamesAction({
  sources,
  waiting,
}: {
  sources: readonly DeviceSource[];
  waiting: readonly DeviceSighting[];
}) {
  const first = [...waiting].sort((a, b) => rank(b) - rank(a)).slice(0, SHOWN);
  if (first.length === 0)
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="status" className="m-0 max-w-prose text-sm">
          {t(
            sources.some((source) => source.individual)
              ? 'netguide.names.reading'
              : 'netguide.names.nothing',
          )}
        </p>
        <DeviceDialog trigger={t('netdev.add')} variant="outline" />
      </div>
    );
  return (
    <ul className="m-0 flex list-none flex-col divide-y p-0">
      {first.map((item) => {
        const name = item.hostname ?? t('netdev.unnamed');
        return (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="m-0 font-medium break-words">{name}</p>
              <ReadingFacts sighting={item} />
            </div>
            <DeviceDialog
              variant="outline"
              trigger={t('netguide.names.action')}
              triggerName={t('netguide.names.actionNamed', {
                item: [name, item.address ?? item.mac].filter(Boolean).join(', '),
              })}
              sighting={item}
            />
          </li>
        );
      })}
    </ul>
  );
}
