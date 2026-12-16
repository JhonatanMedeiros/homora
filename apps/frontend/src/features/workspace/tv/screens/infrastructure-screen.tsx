import { cn } from '@homora/ui/lib/utils';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n';
import type { TvHost } from '../data/index';
import type { ScreenProps } from './screen-props';
import { Light, Panel } from './parts';

function HostState({ online }: { online: TvHost['online'] }) {
  if (online === null) return <StatusLight state="unknown" label={t('tv.host.unknown')} />;
  return online ? (
    <StatusLight state="available" label={t('tv.host.online')} />
  ) : (
    <StatusLight state="unavailable" label={t('tv.host.offline')} />
  );
}

function HostHeading({ host }: { host: TvHost }) {
  return (
    <div className="flex items-center justify-between gap-3">
      {host.name !== null && <h2 className="truncate font-semibold">{host.name}</h2>}
      <span className="ml-auto">
        <HostState online={host.online} />
      </span>
    </div>
  );
}

export function InfrastructureScreen({ hosts }: ScreenProps) {
  return hosts.map((host) => (
    <Panel key={host.key}>
      <HostHeading host={host} />
      <p className="mt-2 text-sm text-muted-foreground">
        {t('tv.host.guests', {
          running: host.guests.filter((guest) => guest.running).length,
          count: host.guests.length,
        })}
      </p>
    </Panel>
  ));
}

export function MapScreen({ hosts }: ScreenProps) {
  return hosts.map((host) => (
    <Panel key={host.key}>
      <HostHeading host={host} />
      <ul className="mt-3 flex flex-col gap-2 border-l pl-4">
        {host.guests.map((guest) => (
          <li key={guest.key}>
            <p className={cn('text-sm', !guest.running && 'text-muted-foreground')}>
              {guest.name}{' '}
              <span className="text-muted-foreground">
                {t(guest.running ? 'tv.host.running' : 'tv.host.stopped')}
              </span>
            </p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 pl-4">
              {guest.monitors.map((monitor) => (
                <li key={monitor.id} className="flex items-center gap-2 text-sm">
                  {monitor.name}
                  <Light state={monitor.state} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Panel>
  ));
}
