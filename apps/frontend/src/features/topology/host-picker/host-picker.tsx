import { useMemo, useState } from 'react';
import type { HostLink } from '@homora/shared';
import { Server } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@homora/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { findGuest, type HostConnection, type HostInventories } from '@/features/topology/hosts';
import { t } from '@/i18n/index';
import { HostPickerChoices } from './host-picker-choices';
import { cn } from '@homora/ui/lib/utils';

type Props = {
  value: HostLink | null;
  onChange: (value: HostLink | null) => void;
  connections: HostConnection[];
  connectionsLoaded: boolean;
  inventories: HostInventories;
  onReload: (connectionId: number, refresh?: boolean) => void;
};

/** "Runs on" section of the service form: connection → node → guest, in a bottom sheet on phones. */
export function HostPicker({
  value,
  onChange,
  connections,
  connectionsLoaded,
  inventories,
  onReload,
}: Props) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [connectionId, setConnectionId] = useState<number | null>(null);
  const [node, setNode] = useState('');
  const [query, setQuery] = useState('');
  const activeId = connectionId ?? value?.connectionId ?? connections[0]?.id ?? null;
  const inventory = activeId === null ? undefined : inventories[activeId];
  const current = value ? findGuest(inventories[value.connectionId], value) : undefined;
  const currentConnection = value && connections.find((item) => item.id === value.connectionId);
  const guests = useMemo(() => {
    if (inventory?.status !== 'ready') return [];
    const needle = query.trim().toLowerCase();
    return inventory.guests.filter(
      (guest) =>
        (!node || guest.node === node) &&
        (!needle ||
          guest.name.toLowerCase().includes(needle) ||
          String(guest.vmid).includes(needle)),
    );
  }, [inventory, node, query]);

  let summary = t('hosts.none');
  if (value) {
    if (current)
      summary = `${current.name || current.vmid} · ${t('hosts.on', { node: current.node })}`;
    else if (inventories[value.connectionId]?.status === 'ready') summary = t('hosts.notFound');
    else
      summary = `${t(`hosts.type.${value.type}`)} ${value.vmid} · ${t('hosts.on', { node: value.node })}`;
  }

  function start() {
    setConnectionId(value?.connectionId ?? connections[0]?.id ?? null);
    setNode(value?.node ?? '');
    setQuery('');
    setOpen(true);
    const id = value?.connectionId ?? connections[0]?.id;
    if (id !== undefined && !inventories[id]) onReload(id);
  }
  function pick(guest: { vmid: number; type: 'qemu' | 'lxc'; node: string }) {
    if (activeId === null) return;
    onChange({ connectionId: activeId, node: guest.node, vmid: guest.vmid, type: guest.type });
    setOpen(false);
  }

  return (
    <Field className="sm:col-span-2">
      <FieldLabel id="service-host-label">{t('hosts.runsOn')}</FieldLabel>
      {connectionsLoaded && connections.length === 0 && !value ? (
        <FieldDescription>{t('hosts.noConnections')}</FieldDescription>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-labelledby="service-host-label"
              className={cn(
                'flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-3 text-sm pointer-coarse:min-h-11',
                !value && 'text-muted-foreground',
              )}
            >
              <Server className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{summary}</span>
              {currentConnection && connections.length > 1 && (
                <small className="shrink-0 text-muted-foreground">{currentConnection.name}</small>
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              className="pointer-coarse:h-11"
              disabled={connections.length === 0}
              onClick={start}
            >
              {value ? t('hosts.change') : t('hosts.choose')}
            </Button>
            {value && (
              <Button
                type="button"
                variant="ghost"
                className="pointer-coarse:h-11"
                onClick={() => onChange(null)}
              >
                {t('hosts.unlink')}
              </Button>
            )}
          </div>
          <FieldDescription>
            {value && inventories[value.connectionId]?.status === 'ready' && !current
              ? t('hosts.notFoundHint')
              : t('hosts.runsOnHint')}
          </FieldDescription>
        </>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side={mobile ? 'bottom' : 'right'}
          className={cn('gap-4', mobile && 'max-h-[85dvh]')}
        >
          <SheetHeader>
            <SheetTitle>{t('hosts.sheetTitle')}</SheetTitle>
            <SheetDescription>{t('hosts.sheetDescription')}</SheetDescription>
          </SheetHeader>
          <HostPickerChoices
            value={value}
            connections={connections}
            inventories={inventories}
            activeId={activeId}
            inventory={inventory}
            node={node}
            query={query}
            guests={guests}
            onConnection={(id) => {
              setConnectionId(id);
              setNode('');
            }}
            onNode={setNode}
            onQuery={setQuery}
            onReload={onReload}
            onPick={pick}
          />
        </SheetContent>
      </Sheet>
    </Field>
  );
}
