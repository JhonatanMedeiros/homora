import { CircleAlert, CircleCheck } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { QrCode } from '@/components/qr-code';
import { t } from '@/i18n';
import { alertLine, alertName, recoveryLine } from './incident-text';
import { incidentLink } from './qr-link';
import type { TvIncidentsNow } from './use-incidents';
import type { TvPresentation } from './use-tv-view';

/** How many are named; the rest is a count, so the banner stays one discreet line or two. */
const NAMED = 3;
/** Nobody scrolls a television: the interruption lists what fits and counts the rest. */
const LISTED = 5;

/** Problems and recoveries above the screen, without covering it or stopping the rotation. */
export function IncidentBanner({ incidents, now }: { incidents: TvIncidentsNow; now: number }) {
  const { active, recoveries, indicator, sound } = incidents;
  const named = active.slice(0, NAMED);
  return (
    <div role="status" className="flex flex-col gap-2 empty:hidden">
      {indicator && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-destructive bg-card px-3 py-2">
          <span className="flex items-center gap-2 font-medium">
            <CircleAlert aria-hidden="true" className="size-4 text-destructive" />
            {active.length === 1 ? t('tv.alert.one') : t('tv.alert.many', { count: active.length })}
          </span>
          {named
            .filter((alert) => alert.name !== null)
            .map((alert) => (
              <span key={alert.key} className="text-sm">
                <strong className="font-medium">{alertName(alert)}</strong>{' '}
                <span className="text-muted-foreground">{alertLine(alert, now)}</span>
              </span>
            ))}
          {active.length > NAMED && (
            <span className="text-sm text-muted-foreground">
              {t('tv.alert.more', { count: active.length - NAMED })}
            </span>
          )}
        </p>
      )}
      {recoveries.map((recovery) => (
        <p
          key={`${recovery.alert.key}:${recovery.at}`}
          className="flex items-center gap-2 rounded-lg border border-success bg-card px-3 py-2"
        >
          <CircleCheck aria-hidden="true" className="size-4 text-success" />
          {recoveryLine(recovery)}
        </p>
      ))}
      {sound.blocked && (
        <p className="text-sm text-muted-foreground">
          {t('tv.alert.soundBlocked')}{' '}
          <Button
            variant="link"
            type="button"
            className="h-auto p-0 whitespace-normal font-normal underline"
            onClick={sound.unblock}
          >
            {t('tv.alert.enableSound')}
          </Button>
        </p>
      )}
    </div>
  );
}

/** The interruption: the problems large enough to read across a room. */
export function IncidentTakeover({
  incidents,
  presentation,
}: {
  incidents: TvIncidentsNow;
  presentation: TvPresentation;
}) {
  const { active } = incidents;
  const { view, profile, now } = presentation;
  const linked = active.flatMap((alert) => {
    const link = incidentLink(alert, view, profile, window.location.origin);
    return link ? [{ alert, link }] : [];
  })[0];
  return (
    <div role="alert" className="flex min-h-0 flex-1 flex-col items-center gap-6 overflow-auto">
      <h1 className="text-4xl text-destructive">
        {active.length === 1 ? t('tv.alert.one') : t('tv.alert.many', { count: active.length })}
      </h1>
      <div className="flex w-full flex-col items-center gap-6 lg:flex-row lg:items-start lg:justify-center">
        <div className="flex w-full max-w-3xl flex-col gap-3">
          <ul className="flex flex-col gap-3">
            {active.slice(0, LISTED).map((alert) => (
              <li key={alert.key} className="rounded-xl border border-destructive bg-card p-4">
                <p className="text-2xl font-semibold">{alertName(alert)}</p>
                <p className="text-muted-foreground">{alertLine(alert, now)}</p>
              </li>
            ))}
          </ul>
          {active.length > LISTED && (
            <p className="text-center text-muted-foreground">
              {t('tv.alert.more', { count: active.length - LISTED })}
            </p>
          )}
        </div>
        <div className="flex flex-col items-center gap-4">
          {linked && (
            <figure className="flex flex-col items-center gap-2 text-center">
              <QrCode
                value={linked.link}
                label={t('tv.alert.qr', { name: alertName(linked.alert) })}
              />
              <figcaption className="max-w-sm text-sm text-muted-foreground">
                {t('tv.alert.qrHint', { address: linked.link })}
              </figcaption>
            </figure>
          )}
          <Button type="button" variant="outline" onClick={incidents.dismiss}>
            {t('tv.alert.back')}
          </Button>
        </div>
      </div>
    </div>
  );
}
