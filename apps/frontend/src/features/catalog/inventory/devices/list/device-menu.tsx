/** Shortcuts for a row of the list. Everything here is also on the device's page or the map. */
import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router';
import { Copy, ExternalLink, Network, Pencil } from 'lucide-react';
import type { ListedDevice } from '@homora/contracts';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@homora/ui/context-menu';
import { copyAddress } from '@/lib/copy-address';
import { t } from '@/i18n';
import { devicePath } from '../device-paths';
import { EditDeviceDialog } from '../edit-device-dialog';

export function DeviceMenu({
  device,
  children,
}: {
  device: ListedDevice;
  /**
   * The row; it opens the menu on right click, long press or the context menu key. Whatever takes
   * the ref gets the keyboard back when the form closes.
   */
  children: (returnTo: RefObject<HTMLAnchorElement | null>) => ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const returnTo = useRef<HTMLAnchorElement>(null);
  const address = device.addresses[0]?.address;
  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>{children(returnTo)}</ContextMenuTrigger>
        {/* A context menu opens to one side of the finger and does not slide sideways, so on a
            phone it takes at most half the width. */}
        <ContextMenuContent
          aria-label={device.name}
          className="max-md:max-w-[calc(50vw-0.75rem)] max-md:min-w-0"
        >
          <ContextMenuItem asChild>
            <Link to={devicePath(device.uid)}>
              <ExternalLink aria-hidden="true" />
              {t('netdev.menu.open')}
            </Link>
          </ContextMenuItem>
          <ContextMenuItem asChild>
            <Link to={`/network/topology?${new URLSearchParams({ q: device.name }).toString()}`}>
              <Network aria-hidden="true" />
              {t('netdev.menu.map')}
            </Link>
          </ContextMenuItem>
          {address ? (
            <ContextMenuItem onSelect={() => void copyAddress(address)}>
              <Copy aria-hidden="true" />
              {t('netdev.menu.copy')}
            </ContextMenuItem>
          ) : null}
          <ContextMenuItem onSelect={() => setEditing(true)}>
            <Pencil aria-hidden="true" />
            {t('netdev.edit')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {editing ? (
        <EditDeviceDialog
          uid={device.uid}
          onClose={() => setEditing(false)}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnTo.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}
