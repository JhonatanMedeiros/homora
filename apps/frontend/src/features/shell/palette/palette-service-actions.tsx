import {
  ArrowRight,
  BellOff,
  Bell,
  CalendarClock,
  Copy,
  ExternalLink,
  FileText,
  Pencil,
  Pin,
  PinOff,
  SquareArrowOutUpRight,
  type LucideIcon,
} from 'lucide-react';
import type { Service } from '@homora/shared';
import { CommandGroup, CommandItem } from '@homora/ui/command';
import { copyAddress } from '@/lib/copy-address';
import { openAddress } from '@/lib/service-links';
import { t } from '@/i18n/index';
import { useServiceAttention } from './use-service-attention';

type Action = { id: string; label: string; icon: LucideIcon; run: () => void };

/**
 * What can be done with one service. The only writes are pinning and acknowledging, both offered
 * with "Undo"; everything else opens a screen where the person confirms.
 */
export function PaletteServiceActions({
  service,
  down,
  run,
  onNavigate,
  onGoToCard,
  onPin,
}: {
  service: Service;
  /** Offline and actually monitored. */
  down: boolean;
  /** Closes the palette, then does the thing. */
  run: (action: () => void) => void;
  onNavigate: (path: string, replace?: boolean, state?: unknown) => void;
  onGoToCard: (service: Service) => void;
  onPin: (id: number, pinned: boolean) => Promise<boolean>;
}) {
  const { togglePinned, acknowledge, unacknowledge, quiet, incident } = useServiceAttention(
    service.id,
    onPin,
  );

  const actions: Action[] = [
    {
      id: 'new-tab',
      label: t('palette.openNewTab'),
      icon: SquareArrowOutUpRight,
      run: () => openAddress(service.url, 'new-tab', service.id),
    },
    {
      id: 'same-tab',
      label: t('palette.openSameTab'),
      icon: ExternalLink,
      run: () => openAddress(service.url, 'same-tab', service.id),
    },
    {
      id: 'copy',
      label: t('palette.copyUrl'),
      icon: Copy,
      run: () => void copyAddress(service.url),
    },
    {
      id: 'details',
      label: t('palette.details'),
      icon: FileText,
      run: () => onNavigate(`/services/${service.id}`),
    },
    {
      id: 'card',
      label: t('palette.goToCard', { name: service.name }),
      icon: ArrowRight,
      run: () => onGoToCard(service),
    },
    {
      id: 'edit',
      label: t('palette.edit'),
      icon: Pencil,
      run: () => onNavigate(`/manage/services/${service.id}/edit`),
    },
    {
      id: 'maintenance',
      label: t('palette.scheduleMaintenance'),
      icon: CalendarClock,
      run: () => onNavigate('/maintenance', false, { serviceId: service.id }),
    },
    {
      id: 'pin',
      label: service.pinned ? t('palette.unpin') : t('palette.pin'),
      icon: service.pinned ? PinOff : Pin,
      run: () => void togglePinned(service),
    },
  ];
  if (quiet)
    actions.push({
      id: 'unacknowledge',
      label: t('palette.unacknowledge'),
      icon: Bell,
      run: () => void unacknowledge(),
    });
  // Without the open incident the mark would quiet nothing.
  else if (down && incident)
    actions.push({
      id: 'acknowledge',
      label: t('palette.acknowledge'),
      icon: BellOff,
      run: () => void acknowledge([service]),
    });

  return (
    <CommandGroup>
      {actions.map((action) => (
        <CommandItem
          key={action.id}
          value={`act-${action.id}`}
          keywords={[action.label]}
          onSelect={() => run(action.run)}
        >
          <action.icon />
          {action.label}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
