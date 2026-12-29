import { useState } from 'react';
import { CardWidgetOptionsDialog } from '@/features/workspace/widgets/index';
import { describeStatus } from '@/lib/status-text';
import { ServiceCardCompact } from '@/features/workspace/cards/service-card-compact';
import { ServiceCardStatusCell } from '@/features/workspace/cards/service-card-status';
import { ServiceCardList } from '@/features/workspace/cards/service-card-list';
import { ServiceCardTile } from '@/features/workspace/cards/service-card-tile';
import { ServiceCardMenu } from '@/features/workspace/cards/service-card-menu';
import { SERVICE_CARD_LI } from '@/features/workspace/cards/service-card-utils';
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
  const [configuring, setConfiguring] = useState<number | null>(null);
  const widgets = (props.widgets ?? []).map((entry) => entry.widget);
  const chosen = widgets.find((widget) => widget.id === configuring);
  // The menu that opened the dialog is gone, so the focus goes back to the card it came from.
  const focusCard = (event: Event) => {
    event.preventDefault();
    document.querySelector<HTMLElement>(`#service-${props.service.id} a`)?.focus();
  };
  return (
    <>
      <ServiceCardMenu
        service={props.service}
        onDetails={props.onDetails}
        onEdit={props.onEdit}
        otherGroups={props.otherGroups}
        onMoveToGroup={props.onMoveToGroup}
        widgets={widgets}
        onConfigureWidget={setConfiguring}
      >
        <li id={`service-${props.service.id}`} className={SERVICE_CARD_LI}>
          {props.grid ? (
            <ServiceCardStatusCell {...layoutProps} />
          ) : props.compact && !props.list ? (
            <ServiceCardCompact {...layoutProps} />
          ) : props.list ? (
            <ServiceCardList {...layoutProps} />
          ) : (
            <ServiceCardTile {...layoutProps} />
          )}
        </li>
      </ServiceCardMenu>
      {chosen && (
        <CardWidgetOptionsDialog
          widget={chosen}
          onClose={() => setConfiguring(null)}
          onCloseAutoFocus={focusCard}
        />
      )}
    </>
  );
}
