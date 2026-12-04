import { useEffect, useState } from 'react';
import { incidents } from '@homora/contracts';
import { api } from '@/lib/api-client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { formatDateTime, t } from '@/i18n';

type Target = { monitorId: string; incidentId: string };
type Detail = { startedAt: number; endedAt: number | null };
const validTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && !Number.isNaN(new Date(value).getTime());

export function IncidentEvidenceDialog({
  target,
  close,
}: {
  target: Target | null;
  close: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);
  const [seenTarget, setSeenTarget] = useState(target);
  if (seenTarget !== target) {
    setSeenTarget(target);
    if (target) {
      setDetail(null);
      setFailed(false);
    }
  }
  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    void api
      .request(incidents.get, {
        params: { id: target.monitorId, incidentId: target.incidentId },
        signal: controller.signal,
      })
      .then((value) => {
        if (
          String(value.id) !== target.incidentId ||
          String(value.serviceId) !== target.monitorId ||
          !validTime(value.startedAt) ||
          !(
            value.endedAt === null ||
            (validTime(value.endedAt) && value.endedAt >= value.startedAt)
          )
        )
          throw new Error('invalid incident');
        return { startedAt: value.startedAt, endedAt: value.endedAt };
      })
      .then((value) => {
        if (!controller.signal.aborted) setDetail(value);
        return null;
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [target]);
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('operationalSummary.evidenceTitle')}</DialogTitle>
          <DialogDescription>
            {target && t('operationalSummary.monitor', { id: target.monitorId })}
          </DialogDescription>
        </DialogHeader>
        {failed ? (
          <p role="alert">{t('operationalSummary.evidenceUnavailable')}</p>
        ) : detail ? (
          <dl className="flex flex-col gap-2">
            <div>
              <dt className="font-medium">{t('operationalSummary.started')}</dt>
              <dd>{formatDateTime(detail.startedAt)}</dd>
            </div>
            <div>
              <dt className="font-medium">{t('operationalSummary.ended')}</dt>
              <dd>
                {detail.endedAt === null
                  ? t('operationalSummary.ongoing')
                  : formatDateTime(detail.endedAt)}
              </dd>
            </div>
          </dl>
        ) : (
          <LoadingRegion label={t('operationalSummary.loading')}>
            <Skeleton className="h-16 w-full" />
          </LoadingRegion>
        )}
      </DialogContent>
    </Dialog>
  );
}
