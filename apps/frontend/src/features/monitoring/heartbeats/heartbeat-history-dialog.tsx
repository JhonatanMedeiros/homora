import { useState } from 'react';
import type { Heartbeat, HeartbeatHistoryItem } from '@homora/contracts';
import { heartbeatRoutes } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { SectionSkeleton } from '@/components/skeletons';
import { t, formatDateTime } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';

export function HeartbeatHistoryDialog({
  heartbeat,
  onClose,
  onCloseAutoFocus,
}: {
  heartbeat: Heartbeat | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <Dialog open={heartbeat !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        {heartbeat && <HeartbeatHistory key={heartbeat.id} heartbeat={heartbeat} />}
      </DialogContent>
    </Dialog>
  );
}
function HeartbeatHistory({ heartbeat }: { heartbeat: Heartbeat }) {
  const [pages, setPages] = useState<number[]>([]);
  const before = pages.at(-1);
  const query = useApiQuery(heartbeatRoutes.history, {
    params: { id: heartbeat.id },
    query: { before },
  });
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('heartbeat.eventsTitle', { name: heartbeat.name })}</DialogTitle>
        <DialogDescription>{t('heartbeat.description')}</DialogDescription>
      </DialogHeader>
      {query.isLoading && <SectionSkeleton label={t('common.loading')} />}
      {query.isError && <p role="alert">{t('heartbeat.loadFailed')}</p>}
      {query.data &&
        (query.data.length === 0 ? (
          <p>{t('heartbeat.eventsEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border">
            {query.data.map((event) => (
              <HeartbeatEventItem key={event.id} event={event} />
            ))}
          </ul>
        ))}
      <div className="flex flex-wrap gap-2">
        {pages.length > 0 && (
          <Button variant="outline" onClick={() => setPages((value) => value.slice(0, -1))}>
            {t('heartbeat.back')}
          </Button>
        )}
        {query.data && query.data.length === 100 && (
          <Button
            variant="outline"
            onClick={() => setPages((value) => [...value, query.data.at(-1)!.id])}
          >
            {t('heartbeat.eventsMore')}
          </Button>
        )}
      </div>
    </>
  );
}

function HeartbeatEventItem({ event }: { event: HeartbeatHistoryItem }) {
  return (
    <li className="flex flex-col gap-1 p-3">
      <div className="flex flex-wrap justify-between gap-2">
        <strong>{t(`heartbeat.event.${event.type}`)}</strong>
        <time dateTime={new Date(event.receivedAt).toISOString()}>
          {formatDateTime(event.receivedAt)}
        </time>
      </div>
      {event.stale && <p className="text-sm text-muted-foreground">{t('heartbeat.event.stale')}</p>}
      {event.duringMaintenance && (
        <p className="text-sm text-muted-foreground">{t('heartbeat.event.maintenance')}</p>
      )}
      {event.occurredAt !== event.receivedAt && (
        <p className="text-sm text-muted-foreground">
          {t('heartbeat.event.occurred', { date: formatDateTime(event.occurredAt) })}
        </p>
      )}
      {event.runId && <code className="break-all text-sm">{event.runId}</code>}
      {event.message && <p className="break-words text-sm">{event.message}</p>}
    </li>
  );
}
