import { Label } from '@homora/ui/label';
import { useEffect, useId, useState, useRef } from 'react';
import type { Maintenance, Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { ImpactConsultation } from '@/features/topology/impact-consultation';
import { maintenance, services as serviceRoutes } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n/index';
import { api } from '@/lib/api-client';
import { launchSimulatedService } from '@/lib/runtime-mode';
import { useNow } from '@/hooks/use-now';

/** Non-persistent, human-reviewed preparation. It never creates or applies a proposal. */
export function MaintenanceReview({
  serviceId,
  services,
  startsAt,
  endsAt,
  excludeId,
}: {
  serviceId: number;
  services?: Pick<Service, 'id' | 'name'>[];
  startsAt?: number;
  endsAt?: number;
  excludeId?: number;
}) {
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [windows, setWindows] = useState<Maintenance[] | null>(null);
  const [readAt, setReadAt] = useState<number | null>(null);
  const now = useNow();
  const [failed, setFailed] = useState(false);
  const [names, setNames] = useState<Pick<Service, 'id' | 'name'>[]>(services ?? []);
  const prefix = useId();
  const [seenQuery, setSeenQuery] = useState({ open, serviceId, attempt, services });
  if (
    seenQuery.open !== open ||
    seenQuery.serviceId !== serviceId ||
    seenQuery.attempt !== attempt ||
    seenQuery.services !== services
  ) {
    setSeenQuery({ open, serviceId, attempt, services });
    if (open) {
      setWindows(null);
      setFailed(false);
    }
  }
  const requestedAttempt = useRef(attempt);
  useEffect(() => {
    const generation = attempt;
    requestedAttempt.current = generation;
    if (!open) return;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted && Object.is(requestedAttempt.current, generation);
    void api
      .request(maintenance.ofService, { params: { id: serviceId }, signal: controller.signal })
      .then(({ windows: rows }) => {
        // Overlaps are computed from these numbers: a malformed window would hide a conflict.
        const valid =
          Array.isArray(rows) &&
          rows.every(
            (row) =>
              Number.isSafeInteger(row.id) &&
              row.id > 0 &&
              row.serviceId === serviceId &&
              Number.isSafeInteger(row.startsAt) &&
              Number.isSafeInteger(row.endsAt) &&
              row.endsAt >= row.startsAt,
          );
        if (!valid) throw new Error('invalid');
        return rows;
      })
      .then((data) => {
        if (isCurrent()) {
          setWindows(data);
          setReadAt(Date.now());
        }
        return null;
      })
      .catch(() => {
        if (isCurrent()) setFailed(true);
      });
    if (!services)
      void api
        .request(serviceRoutes.list, { signal: controller.signal })
        .then((data) => {
          if (isCurrent())
            setNames(
              data.filter(
                (item) =>
                  Number.isSafeInteger(item.id) && item.id > 0 && typeof item.name === 'string',
              ),
            );
          return null;
        })
        .catch(() => {});
    return () => controller.abort();
  }, [open, serviceId, attempt, services]);
  const valid = Number.isFinite(startsAt) && Number.isFinite(endsAt) && endsAt! > startsAt!;
  const overlaps =
    valid &&
    windows?.some(
      (window) => window.id !== excludeId && window.startsAt < endsAt! && window.endsAt > startsAt!,
    );
  return (
    <section
      className="flex flex-col gap-3 rounded-md border p-3"
      aria-label={t('maintenanceReview.title')}
    >
      <h3 className="font-semibold">{t('maintenanceReview.title')}</h3>
      {open ? (
        <>
          <p className="text-sm text-muted-foreground">{t('maintenanceReview.guidance')}</p>
          <ul className="flex flex-col gap-2">
            {(['scope', 'window', 'after'] as const).map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Checkbox id={`${prefix}-${item}`} />
                <Label htmlFor={`${prefix}-${item}`} className="text-sm">
                  {t(`maintenanceReview.check.${item}`)}
                </Label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t('maintenanceReview.ephemeral')}</p>
          {failed ? (
            <p role="alert">{t('maintenanceReview.loadError')}</p>
          ) : windows ? (
            valid ? (
              <p className="text-sm">
                {t(overlaps ? 'maintenanceReview.overlap' : 'maintenanceReview.noOverlap')}
              </p>
            ) : (
              <p className="text-sm">{t('maintenanceReview.enterWindow')}</p>
            )
          ) : (
            <p role="status">{t('common.loading')}</p>
          )}
          {windows && readAt !== null && (
            <p className="text-xs text-muted-foreground">
              {t('maintenanceReview.readAt', { time: formatDateTime(readAt) })}
            </p>
          )}
          {windows && readAt !== null && now - readAt > 120_000 && (
            <p role="status">{t('impactQuery.stale')}</p>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => setAttempt((n) => n + 1)}
          >
            {t('maintenanceReview.refreshWindows')}
          </Button>
          <p className="text-xs text-muted-foreground">{t('maintenanceReview.recheck')}</p>
          <ImpactConsultation
            roots={[
              {
                id: serviceId,
                name: names.find((item) => item.id === serviceId)?.name ?? String(serviceId),
              },
            ]}
            services={names}
            onSelect={(id) => {
              if (!launchSimulatedService(id)) window.location.href = `/services/${id}`;
            }}
          />
        </>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => setOpen(true)}
        >
          {t('maintenanceReview.open')}
        </Button>
      )}
    </section>
  );
}
