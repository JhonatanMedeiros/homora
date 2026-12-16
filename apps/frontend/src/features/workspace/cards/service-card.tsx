import { describeStatus } from '@/lib/status-text';
import { ServiceCardCompact } from '@/features/workspace/cards/service-card-compact';
import { ServiceCardStatusCell } from '@/features/workspace/cards/service-card-status';
import { ServiceCardList } from '@/features/workspace/cards/service-card-list';
import { ServiceCardTile } from '@/features/workspace/cards/service-card-tile';
import type { ServiceCardProps } from '@/features/workspace/cards/service-card.types';

/** A service in compact, list, card or status grid view; each layout owns its own markup and interaction state. */
export function ServiceCard(props: ServiceCardProps) {
  const view = describeStatus(props.status, props.blocked, {
    monitor: props.monitor,
    downSince: props.incident?.startedAt,
    checkType: props.service.checkType,
    maintenanceUntil: props.maintenanceUntil,
  });
  const layoutProps = { ...props, view };
  if (props.grid) return <ServiceCardStatusCell {...layoutProps} />;
  if (props.compact && !props.list) return <ServiceCardCompact {...layoutProps} />;
  return props.list ? <ServiceCardList {...layoutProps} /> : <ServiceCardTile {...layoutProps} />;
}
