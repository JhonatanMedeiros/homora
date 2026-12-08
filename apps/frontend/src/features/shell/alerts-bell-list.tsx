import type { InboxPage } from '@homora/contracts';
import { AutoApprovalRow } from './auto-approval-row';
import { NotificationRow } from './notification-row';
import { formatWhen } from './notification-time';

type Item = InboxPage['items'][number];

/** One row per notification; an automatic approval gets its own, with the way to undo it. */
export function AlertsList({
  items,
  busy,
  busyKey,
  onService,
  onDone,
  onRead,
}: {
  items: Item[] | undefined;
  busy: boolean;
  busyKey: string | null;
  onService: (item: Item, serviceId: number) => void;
  onDone: () => void;
  onRead: (id: number) => void;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {items?.map((item) =>
        item.kind === 'auto-approved' ? (
          <AutoApprovalRow
            key={item.id}
            item={{ ...item, proposalId: item.proposalId ?? null }}
            when={formatWhen(item.confirmedAt)}
            busy={busy}
            onDone={onDone}
            onRead={() => onRead(item.id)}
          />
        ) : (
          <NotificationRow
            key={item.id}
            item={item}
            busy={busy}
            pressed={busyKey === String(item.id)}
            onOpen={(serviceId) => onService(item, serviceId)}
            onRead={() => onRead(item.id)}
          />
        ),
      )}
    </ul>
  );
}
