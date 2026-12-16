import type { ReactNode } from 'react';
import { Copy, ExternalLink, Info, Link2, Pencil } from 'lucide-react';
import type { Service } from '@homora/shared';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@homora/ui/context-menu';
import { copyAddress } from '@/lib/copy-address';
import { handleServiceLaunch } from '@/lib/runtime-mode';
import { t } from '@/i18n/index';

type Props = {
  service: Service;
  canEdit: boolean;
  onDetails: () => void;
  onAddDependency: () => void;
  onEdit: () => void;
  /** The tile; it opens the menu on right click, long press or the context menu key. */
  children: ReactNode;
};

/** Shortcuts for a service on the map. Everything here is also in the details panel. */
export function HostMapTileMenu({
  service,
  canEdit,
  onDetails,
  onAddDependency,
  onEdit,
  children,
}: Props) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent aria-label={service.name}>
        <ContextMenuItem asChild>
          <a
            href={service.url}
            target={service.openTarget === 'same-tab' ? undefined : '_blank'}
            rel="noopener noreferrer"
            onClick={(event) => handleServiceLaunch(event, service.id, service.url)}
          >
            <ExternalLink aria-hidden="true" />
            {t('map.panel.openService')}
          </a>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyAddress(service.url)}>
          <Copy aria-hidden="true" />
          {t('map.menu.copy')}
        </ContextMenuItem>
        <ContextMenuItem onSelect={onDetails}>
          <Info aria-hidden="true" />
          {t('map.menu.details')}
        </ContextMenuItem>
        {canEdit && (
          <ContextMenuItem onSelect={onAddDependency}>
            <Link2 aria-hidden="true" />
            {t('dependencies.add')}
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={onEdit}>
          <Pencil aria-hidden="true" />
          {t('common.edit')}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
