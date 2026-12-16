import type { HostLink } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { EmptyNote } from '@/components/empty-note';
import { FormError } from '@/components/form-error';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import type { HostConnection, HostInventories } from '../hosts';

type Guest = { vmid: number; type: 'qemu' | 'lxc'; node: string; name: string; status: string };

/** What the sheet offers: the connection, the node, a search and the guests that match. */
export function HostPickerChoices({
  value,
  connections,
  inventories,
  activeId,
  inventory,
  node,
  query,
  guests,
  onConnection,
  onNode,
  onQuery,
  onReload,
  onPick,
}: {
  value: HostLink | null;
  connections: HostConnection[];
  inventories: HostInventories;
  activeId: number | null;
  inventory: HostInventories[number] | undefined;
  node: string;
  query: string;
  guests: Guest[];
  onConnection: (id: number) => void;
  onNode: (node: string) => void;
  onQuery: (query: string) => void;
  onReload: (connectionId: number, refresh?: boolean) => void;
  onPick: (guest: Guest) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4">
      {connections.length > 1 && (
        <Field>
          <FieldLabel htmlFor="host-connection">{t('hosts.connection')}</FieldLabel>
          <FormSelect
            id="host-connection"
            aria-label={t('hosts.connection')}
            value={activeId ?? ''}
            onChange={(event) => {
              const id = Number(event.target.value);
              onConnection(id);
              if (!inventories[id]) onReload(id);
            }}
          >
            {connections.map((connection) => (
              <FormSelectOption key={connection.id} value={connection.id}>
                {connection.name}
              </FormSelectOption>
            ))}
          </FormSelect>
        </Field>
      )}
      {inventory?.status === 'ready' && (
        <Field>
          <FieldLabel htmlFor="host-node">{t('hosts.node')}</FieldLabel>
          <FormSelect
            id="host-node"
            aria-label={t('hosts.node')}
            value={node}
            onChange={(event) => onNode(event.target.value)}
          >
            <FormSelectOption value="">{t('hosts.allNodes')}</FormSelectOption>
            {inventory.nodes.map((item) => (
              <FormSelectOption key={item.name} value={item.name}>
                {item.name}
              </FormSelectOption>
            ))}
          </FormSelect>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="host-search">{t('hosts.search')}</FieldLabel>
        <Input
          id="host-search"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={t('hosts.searchPlaceholder')}
        />
      </Field>
      <div role="status" className="empty:hidden">
        {inventory?.status === 'loading' && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> {t('hosts.loading')}
          </p>
        )}
      </div>
      {inventory?.status === 'error' && (
        <div className="flex flex-col items-start gap-2">
          <FormError>{t('hosts.loadError')}</FormError>
          <Button
            type="button"
            variant="outline"
            onClick={() => activeId !== null && onReload(activeId, true)}
          >
            {t('hosts.retry')}
          </Button>
        </div>
      )}
      {inventory?.status === 'ready' &&
        (guests.length === 0 ? (
          <EmptyNote>{t('hosts.noGuests')}</EmptyNote>
        ) : (
          <ul
            aria-label={t('hosts.guests')}
            className="flex min-h-0 flex-col gap-1 overflow-y-auto"
          >
            {guests.map((guest) => {
              const selected =
                value?.connectionId === activeId &&
                value.node === guest.node &&
                value.vmid === guest.vmid &&
                value.type === guest.type;
              return (
                <li key={`${guest.node}:${guest.type}:${guest.vmid}`}>
                  <Button
                    type="button"
                    variant={selected ? 'secondary' : 'ghost'}
                    aria-pressed={selected}
                    className="h-auto min-h-11 w-full justify-between gap-3 py-2 text-left"
                    onClick={() => onPick(guest)}
                  >
                    <span className="min-w-0 truncate">
                      {guest.name || t(`hosts.type.${guest.type}`)}
                      <small className="block font-mono text-xs font-normal text-muted-foreground">
                        {guest.vmid} · {t(`hosts.type.${guest.type}`)} · {guest.node}
                      </small>
                    </span>
                    <small className="shrink-0 text-muted-foreground">
                      {guest.status === 'running'
                        ? t('hosts.state.running')
                        : guest.status === 'stopped'
                          ? t('hosts.state.stopped')
                          : t('hosts.state.other')}
                    </small>
                  </Button>
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
}
