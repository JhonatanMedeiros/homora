import { Button } from '@homora/ui/button';
import { PROBE_DOT } from './probes/index';
import { HostAddress } from '@/components/host-address';
import type { HostRailItem } from '@/features/topology/hosts';
import type { LightState } from '@/lib/services';
import type { CheckType } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';

const showAll = () => true;

export type RailProbe = {
  id: number;
  name: string;
  address: string;
  checkType: CheckType;
  state: LightState;
  /** The state in words, so the light never carries the meaning alone. */
  label: string;
  /** Latency or a short fallback. */
  meta: string | null;
};

export const ITEM =
  'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm outline-none transition-colors pointer-coarse:min-h-11 focus-visible:ring-2 focus-visible:ring-ring hover:bg-accent hover:text-accent-foreground';

const PROBE_ORDER: Record<LightState, number> = {
  unavailable: 0,
  degraded: 1,
  unknown: 2,
  maintenance: 3,
  available: 4,
};

const PROBE_BAR: Record<LightState, string> = {
  available: 'bg-success/75',
  degraded: 'bg-warning',
  maintenance: 'bg-info',
  unavailable: 'bg-destructive',
  unknown: 'bg-muted-foreground/40',
};

/** Short protocol names are the same in every language. */
const CHECK_BADGE: Record<CheckType, string> = {
  http: 'HTTP',
  keyword: 'HTTP',
  json: 'HTTP',
  tcp: 'TCP',
  ping: 'ICMP',
  dns: 'DNS',
  tls: 'TLS',
  postgres: 'PG',
  mysql: 'MYSQL',
  redis: 'REDIS',
};

/** One button per Proxmox node that runs cards, with its state and how many are down. */
export function HostsBlock({
  items,
  onSelect,
}: {
  items: HostRailItem[];
  onSelect: (item: HostRailItem) => void;
}) {
  return (
    <section aria-label={t('rail.hosts')} className="flex flex-col gap-0.5">
      <h2 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{t('rail.hosts')}</h2>
      {items.map((item) => (
        <Button
          variant="ghost"
          key={item.key}
          type="button"
          onClick={() => onSelect(item)}
          className={cn('h-auto p-0 whitespace-normal font-normal', ITEM, 'text-muted-foreground')}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                'size-2 shrink-0 rounded-full',
                item.state === 'online' && 'bg-success',
                item.state === 'offline' && 'bg-destructive',
                item.state === 'unknown' && 'border border-muted-foreground',
              )}
            />
            <span className="truncate">{item.node}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums">
            {item.state === 'offline' && (
              <span className="text-destructive">{t('filter.status.down')}</span>
            )}
            {item.state === 'unknown' && <span>{t('summarygrid.hosts.state.unknown')}</span>}
            {item.state === 'online' && (
              <span className="sr-only">{t('summarygrid.hosts.state.online')}</span>
            )}
            {item.down > 0 && item.state !== 'offline' && (
              <span className="text-destructive">{item.down}</span>
            )}
            {item.total}
          </span>
        </Button>
      ))}
    </section>
  );
}

/** "Rental Manager — origem" reads as a name and a detail; without a dash the detail is the host. */
function splitProbeName(probe: RailProbe) {
  const [head, ...rest] = probe.name.split(' — ');
  if (rest.length > 0) return { title: head, detail: rest.join(' — '), isHost: false };
  return { title: probe.name, detail: probe.address, isHost: true };
}

/** A probe with its state, protocol and latency; any of them opens Probes. */
function ProbeRow({
  probe,
  onOpen,
  shows,
}: {
  probe: RailProbe;
  onOpen: () => void;
  shows: (field: string) => boolean;
}) {
  const { title, detail, isHost } = splitProbeName(probe);
  const bad = probe.state === 'unavailable';
  return (
    <Button
      variant="ghost"
      type="button"
      onClick={onOpen}
      className={cn(
        'h-auto p-0 whitespace-normal font-normal',
        ITEM,
        'justify-start gap-2.5 py-2',
        bad ? 'bg-destructive/10 ring-1 ring-destructive/30' : 'text-muted-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-2 shrink-0 rounded-full', PROBE_DOT[probe.state])}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-foreground">{title}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span className="shrink-0 rounded border px-1 font-mono text-[11px] leading-4">
            {CHECK_BADGE[probe.checkType]}
          </span>
          {shows('address') &&
            (isHost ? <HostAddress url={detail} /> : <span className="truncate">{detail}</span>)}
        </span>
      </span>
      <span
        className={cn(
          'shrink-0 font-mono text-xs tabular-nums',
          bad && 'font-medium text-destructive',
          probe.state === 'degraded' && 'text-warning',
        )}
      >
        {(shows('latency') && probe.meta) || probe.label}
        {shows('latency') && probe.meta && <span className="sr-only"> {probe.label}</span>}
      </span>
    </Button>
  );
}

export function ProbesBlock({
  items,
  onOpen,
  shows = showAll,
}: {
  items: RailProbe[];
  onOpen: () => void;
  shows?: (field: string) => boolean;
}) {
  const sorted = [...items].sort((a, b) => PROBE_ORDER[a.state] - PROBE_ORDER[b.state]);
  const ok = items.filter((probe) => probe.state === 'available').length;
  return (
    <section aria-label={t('rail.probes')} className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between px-2.5 pb-1">
        <h2 className="text-xs font-medium text-muted-foreground">{t('rail.probes')}</h2>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {t('rail.probes.summary', { ok, total: items.length })}
        </span>
      </div>
      <div aria-hidden="true" className="flex gap-0.5 px-2.5 pb-2">
        {sorted.map((probe) => (
          <span key={probe.id} className={cn('h-1 flex-1 rounded-full', PROBE_BAR[probe.state])} />
        ))}
      </div>
      {sorted.map((probe) => (
        <ProbeRow key={probe.id} probe={probe} onOpen={onOpen} shows={shows} />
      ))}
    </section>
  );
}
