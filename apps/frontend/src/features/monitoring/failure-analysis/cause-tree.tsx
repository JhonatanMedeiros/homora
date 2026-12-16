import { type ReactNode } from 'react';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { StatusLight } from '@/components/status-light';
import type { LightState } from '@/lib/services';
import type { HostPath } from '@/features/topology/host-paths';
import { t } from '@/i18n';
import { impactTree, type ImpactHost } from './impact-tree';

/** One level of the tree. The 1px connectors are drawn by each item, so the last one stops short. */
function Branches({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-none flex-col p-0">{children}</ul>;
}

function Branch({ children }: { children: ReactNode }) {
  return (
    <li className="relative pl-5 before:absolute before:inset-y-0 before:left-1.5 before:border-l before:border-muted-foreground/50 after:absolute after:top-4.5 after:left-1.5 after:w-2.5 after:border-t after:border-muted-foreground/50 last:before:bottom-auto last:before:h-4.5 pointer-coarse:after:top-6 pointer-coarse:last:before:h-6">
      {children}
    </li>
  );
}

const rowClass = 'flex min-h-9 flex-wrap items-center gap-x-2 text-sm pointer-coarse:min-h-12';

function Leaf({ services, onOpen }: { services: Service[]; onOpen: (service: Service) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5 py-0.5">
      {services.map((service) => (
        <Button
          key={service.id}
          type="button"
          size="sm"
          variant="outline"
          aria-label={t('causes.open', { name: service.name })}
          onClick={() => onOpen(service)}
          className="max-w-full"
        >
          <span className="truncate">{service.name}</span>
        </Button>
      ))}
    </div>
  );
}

const STATES = {
  online: { light: 'available', label: 'causes.state.online' },
  running: { light: 'available', label: 'causes.state.running' },
  offline: { light: 'unavailable', label: 'causes.state.offline' },
  stopped: { light: 'unavailable', label: 'causes.state.stopped' },
  unknown: { light: 'unknown', label: 'causes.state.unknown' },
} as const satisfies Record<string, { light: LightState; label: string }>;

type ComponentStatus = keyof typeof STATES;

/** A node or guest, with the state its inventory reports. */
function Component({
  label,
  name,
  status,
}: {
  label: string;
  name: string;
  /** As the inventory words it; anything else is shown as unknown. */
  status: string;
}) {
  const state = STATES[Object.hasOwn(STATES, status) ? (status as ComponentStatus) : 'unknown'];
  return (
    <p className={rowClass}>
      <span className="font-mono text-xs text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate">{name}</span>
      <StatusLight state={state.light} label={t(state.label)} className="text-xs" />
    </p>
  );
}

function Host({ host, onOpen }: { host: ImpactHost; onOpen: (service: Service) => void }) {
  return (
    <>
      <Component label={t('causes.node')} name={host.node} status={host.nodeStatus} />
      <Branches>
        {host.guests.map((item) => (
          <Branch key={item.key}>
            <Component
              label={`${item.guest.type === 'lxc' ? 'CT' : 'VM'} ${item.guest.vmid}`}
              name={item.guest.name}
              // An offline node says nothing about its guests.
              status={host.nodeStatus === 'offline' ? 'unknown' : item.guest.status}
            />
            <Branches>
              <Branch>
                <Leaf services={item.services} onOpen={onOpen} />
              </Branch>
            </Branches>
          </Branch>
        ))}
        {host.services.length > 0 && (
          <Branch>
            <Leaf services={host.services} onOpen={onOpen} />
          </Branch>
        )}
      </Branches>
    </>
  );
}

/** What a likely cause reaches: node and guest where an integration knows them, then services. */
export function CauseTree({
  services,
  paths,
  onOpen,
}: {
  services: Service[];
  paths: Map<number, HostPath>;
  onOpen: (service: Service) => void;
}) {
  const tree = impactTree(services, paths);
  return (
    <Branches>
      {tree.hosts.map((host) => (
        <Branch key={host.key}>
          <Host host={host} onOpen={onOpen} />
        </Branch>
      ))}
      {tree.direct.length > 0 && (
        <Branch>
          <Leaf services={tree.direct} onOpen={onOpen} />
        </Branch>
      )}
    </Branches>
  );
}
