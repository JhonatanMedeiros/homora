import { cn } from '@homora/ui/lib/utils';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import { StatusLight } from '@/components/status-light';
import { StatusMeta } from './service-card-common';
import type { ServiceCardLayoutProps } from './service-card.types';

/** The state of a tile at its foot, with the links menu and when it was last seen. */
export function ServiceTileFooter({
  service,
  view,
}: Pick<ServiceCardLayoutProps, 'service' | 'view'>) {
  const isBlocked = view.blocked;
  return (
    <div
      className={cn(
        'mt-auto flex items-center justify-between gap-3 border-t pt-3',
        view.failing && !isBlocked && 'border-destructive/35',
      )}
    >
      <StatusLight state={view.state} blocked={isBlocked} label={view.label} />
      <div className="relative z-10 -my-1 flex min-w-0 items-center gap-2">
        <ServiceLinksMenu service={service} side="top" className="-mr-1" />
        <StatusMeta tag={view.tag} meta={view.meta} title={view.title} />
      </div>
    </div>
  );
}
