import type { Service } from '@homora/shared';
import { Server } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@homora/ui/accordion';
import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  buildHostView,
  serviceImpact,
  type HostConnection,
  type HostInventories,
} from '@/features/topology/hosts';
import type { ServiceStatus } from '@/lib/services';
import { healthCompare, serviceHealth } from '@/features/topology/host-health';
import { t } from '@/i18n';
import { ServiceRow } from './host-picker/index';

type Props = {
  services: Service[];
  connections: HostConnection[];
  inventories: HostInventories;
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  onEdit?: (service: Service) => void;
  /** Show only this node (from the "See impact" banner link). */
  /** Manual-dependency hints by service id ("may be affected through ..."). */
  notes?: Record<number, string>;
  nodeFilter?: { connectionId: number; node: string } | null;
  onClearFilter?: () => void;
  /** Name of the page a service is on; undefined with a single page. */
  pageName?: (service: Service) => string | undefined;
  /** Failing and slow services first inside each guest, the same order the map uses. */
  problemsFirst?: boolean;
};

const noNotes: NonNullable<Props['notes']> = {};

const count = (n: number) => t('hosts.view.services', { count: n });

/**
 * Services by infrastructure host. It is the complete, accessible equivalent of the future Map:
 * everything is reachable by keyboard, and state is always written out, never only colored.
 */
export function HostView({
  services,
  connections,
  inventories,
  statuses,
  blockedIds,
  onEdit,
  notes = noNotes,
  nodeFilter = null,
  onClearFilter,
  pageName,
  problemsFirst = false,
}: Props) {
  const mobile = useIsMobile();
  const full = buildHostView(
    services,
    connections,
    inventories,
    problemsFirst
      ? healthCompare((service) => serviceHealth(statuses[service.id], blockedIds.has(service.id)))
      : undefined,
  );
  const model = nodeFilter
    ? {
        ...full,
        nodes: full.nodes.filter(
          (node) =>
            node.connectionId === nodeFilter.connectionId && node.node.name === nodeFilter.node,
        ),
        notFound: [],
        unavailable: [],
        external: [],
        unlinked: [],
      }
    : full;
  const rows = (items: Service[]) => (
    <ul className="flex flex-col divide-y">
      {items.map((service) => (
        <ServiceRow
          key={service.id}
          service={service}
          status={statuses[service.id]}
          blocked={blockedIds.has(service.id)}
          impact={serviceImpact(
            service,
            statuses[service.id]?.status,
            blockedIds.has(service.id),
            connections,
            inventories,
          )}
          note={notes[service.id]}
          page={pageName?.(service)}
          onEdit={onEdit}
        />
      ))}
    </ul>
  );
  const sections = [
    {
      key: 'notFound',
      title: t('hosts.view.notFound'),
      items: model.notFound,
      hint: t('hosts.notFoundHint'),
    },
    {
      key: 'unavailable',
      title: t('hosts.view.unavailable'),
      items: model.unavailable,
      hint: t('hosts.view.unavailableHint'),
    },
    {
      key: 'external',
      title: t('hosts.view.external'),
      items: model.external,
      hint: t('hosts.view.externalHint'),
    },
    { key: 'unlinked', title: t('hosts.view.unlinked'), items: model.unlinked, hint: '' },
  ].filter((section) => section.items.length > 0);
  const nodeKeys = model.nodes.map((node) => node.key);
  const linked = services.some((service) => service.host);
  return (
    <section
      aria-label={t('hosts.view.title')}
      data-homora="host-view"
      className="flex flex-col gap-4"
    >
      {nodeFilter && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          {t('hosts.view.filter', { node: nodeFilter.node })}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 pointer-coarse:min-h-11"
            onClick={onClearFilter}
          >
            {t('hosts.view.clearFilter')}
          </Button>
        </p>
      )}
      {!linked && !nodeFilter && (
        <EmptyNote>{`${t('hosts.view.empty')} ${t('hosts.view.emptyHint')}`}</EmptyNote>
      )}
      <Accordion
        type="multiple"
        // Phones start collapsed except the first node; wide screens show everything.
        defaultValue={mobile ? nodeKeys.slice(0, 1) : nodeKeys}
        key={`${mobile}:${nodeKeys.join('|')}`}
        className="flex flex-col gap-3"
      >
        {model.nodes.map((node) => (
          <AccordionItem key={node.key} value={node.key} className="rounded-lg border bg-card px-4">
            <AccordionTrigger className="min-h-11 gap-3">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                <Server className="size-4 shrink-0" aria-hidden="true" />
                <span className="font-medium">{node.node.name}</span>
                {connections.length > 1 && (
                  <small className="text-muted-foreground">{node.connectionName}</small>
                )}
                <small className="text-muted-foreground">
                  {t(`hosts.node.${node.node.status}`)} · {count(node.count)}
                  {node.node.status === 'offline' &&
                    ` · ${t('hosts.view.affected', { count: node.count })}`}
                </small>
              </span>
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-4">
              {node.guests.map((group) => (
                <div key={group.key} className="flex flex-col">
                  <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium">
                    {group.guest.name || t(`hosts.type.${group.guest.type}`)}
                    <small className="font-mono text-xs font-normal text-muted-foreground">
                      {group.guest.vmid} · {t(`hosts.type.${group.guest.type}`)} ·{' '}
                      {group.guest.status === 'running'
                        ? t('hosts.state.running')
                        : group.guest.status === 'stopped'
                          ? t('hosts.state.stopped')
                          : t('hosts.state.other')}
                    </small>
                  </h3>
                  {rows(group.services)}
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {sections.map((section) => (
        <div key={section.key} className="flex flex-col gap-1 rounded-lg border bg-card px-4 py-3">
          <h2 className="text-sm font-medium">
            {section.title}{' '}
            <small className="font-normal text-muted-foreground">
              {count(section.items.length)}
            </small>
          </h2>
          {section.hint && <p className="text-xs text-muted-foreground">{section.hint}</p>}
          {rows(section.items)}
        </div>
      ))}
    </section>
  );
}
