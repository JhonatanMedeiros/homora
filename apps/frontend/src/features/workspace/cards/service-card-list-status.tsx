import { StatusLight } from '@/components/status-light';
import { UptimePercent } from '@/features/monitoring/uptime/index';
import { StatusMeta } from './service-card-common';
import type { ServiceCardLayoutProps } from './service-card.types';

/** The state in words, when it was last seen and the uptime of the period, in a row. */
export function ListStatus({ view, uptime }: Pick<ServiceCardLayoutProps, 'view' | 'uptime'>) {
  return (
    <>
      <StatusLight
        state={view.state}
        blocked={view.blocked}
        label={view.label}
        className="shrink-0 max-sm:[&>span:last-child]:sr-only"
      />
      <StatusMeta tag={view.tag} meta={view.meta} title={view.title} />
      <UptimePercent summary={uptime} />
    </>
  );
}
