import type { Service } from '@homora/shared';
import { ServiceDrawer } from '@/features/catalog/service-drawer';
import type { useServices } from '@/features/catalog/use-services';
import { detailsFor } from './details-props';
import type { useHomeArea } from '../use-home-area';

type Area = ReturnType<typeof useHomeArea>;
type Range = Parameters<typeof detailsFor>[1]['range'];

/** The side sheet with a service's details, opened from the Summary. */
export function HomeDrawer({
  service,
  data,
  area,
  range,
  onRangeChange,
  onClose,
  onShowMap,
  onEditAccess,
}: {
  service: Service | null;
  data: ReturnType<typeof useServices>;
  area: Area;
  range: Range;
  onRangeChange: (range: Range) => void;
  onClose: () => void;
  onShowMap: () => void;
  onEditAccess: (id: number) => void;
}) {
  const { sources, health, actions } = area;
  const details = (item: Service) =>
    detailsFor(item, {
      data,
      sources,
      health,
      range,
      onRangeChange,
      onTogglePinned: (entry) => void actions.togglePinned(entry),
      onShowMap,
      onAllowMonitoring: (entry) => onEditAccess(entry.id),
    });
  return (
    <ServiceDrawer
      {...(service ? details(service) : { blocked: false, range, onRangeChange })}
      service={service}
      onClose={onClose}
    />
  );
}
