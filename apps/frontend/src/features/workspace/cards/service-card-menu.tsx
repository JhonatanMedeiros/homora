import type { ReactNode } from 'react';
import { Copy, ExternalLink, FolderInput, Info, Pencil, SlidersHorizontal } from 'lucide-react';
import type { Service } from '@homora/shared';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@homora/ui/context-menu';
import { copyAddress } from '@/lib/copy-address';
import { handleServiceLaunch } from '@/lib/runtime-mode';
import { t } from '@/i18n/index';

type Props = {
  service: Service;
  onDetails?: () => void;
  onEdit: () => void;
  /** Groups the service can move to (the current one left out); the entry is hidden when empty. */
  otherGroups?: string[];
  onMoveToGroup?: (group: string) => void;
  /** Widgets of the card whose shown information can be chosen. */
  widgets?: { id: number; name: string }[];
  onConfigureWidget?: (id: number) => void;
  /** The card's list item; it opens the menu on right click, long press or the context menu key. */
  children: ReactNode;
};

const noGroups: string[] = [];

/** Shortcuts for a service card. Everything here is also reachable from the card itself or its details. */
export function ServiceCardMenu({
  service,
  onDetails,
  onEdit,
  otherGroups = noGroups,
  onMoveToGroup,
  widgets,
  onConfigureWidget,
  children,
}: Props) {
  const canMove = onMoveToGroup !== undefined && otherGroups.length > 0;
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
            {t('card.menu.open')}
          </a>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyAddress(service.url)}>
          <Copy aria-hidden="true" />
          {t('card.menu.copy')}
        </ContextMenuItem>
        {onDetails && (
          <ContextMenuItem onSelect={onDetails}>
            <Info aria-hidden="true" />
            {t('card.menu.details')}
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={onEdit}>
          <Pencil aria-hidden="true" />
          {t('common.edit')}
        </ContextMenuItem>
        {onConfigureWidget &&
          widgets?.map((widget) => (
            <ContextMenuItem key={widget.id} onSelect={() => onConfigureWidget(widget.id)}>
              <SlidersHorizontal aria-hidden="true" />
              {t('shownFields.configure', { name: widget.name })}
            </ContextMenuItem>
          ))}
        {canMove && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <FolderInput aria-hidden="true" />
              {t('card.moveToGroup')}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {otherGroups.map((group) => (
                <ContextMenuItem key={group} onSelect={() => onMoveToGroup(group)}>
                  {group}
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
