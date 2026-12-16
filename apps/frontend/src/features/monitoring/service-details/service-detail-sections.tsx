import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Service } from '@homora/shared';
import { CopyButton } from '@/components/copy-button';
import { ServiceIcon } from '@/components/service-icon';
import { StatusLight } from '@/components/status-light';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatTime, t } from '@/i18n/index';
import { formatDuration, reasonText } from '@/lib/failure-text';
import { hostOf } from '@/lib/services';

import { type ServiceDetailView } from './service-detail-model';

/** Back to Services, where the card sits, and optional prev/next service stepping. */
function DetailBreadcrumb({
  screen,
  services,
}: {
  screen: ServiceDetailView;
  services: Service[];
}) {
  const { service, navigate } = screen;
  const index = services.findIndex((item) => item.id === service.id);
  const previous = index > 0 ? services[index - 1] : null;
  const next = index >= 0 && index < services.length - 1 ? services[index + 1] : null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <nav
        aria-label={t('detail.breadcrumb')}
        className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-muted-foreground"
      >
        <a
          href="/services"
          onClick={(event) => {
            event.preventDefault();
            navigate('/services');
          }}
          className="inline-flex items-center gap-1 text-accent-text hover:underline pointer-coarse:min-h-11 pointer-coarse:px-1"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {t('detail.back')}
        </a>
        <span aria-hidden="true">/</span>
        <span>{service.category}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{service.name}</span>
      </nav>
      {services.length > 1 && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={!previous}
            aria-label={
              previous ? t('detail.nav.previous', { name: previous.name }) : t('detail.back')
            }
            title={previous ? t('detail.nav.previous', { name: previous.name }) : undefined}
            onClick={() => previous && navigate(`/services/${previous.id}`)}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={!next}
            aria-label={next ? t('detail.nav.next', { name: next.name }) : t('detail.back')}
            title={next ? t('detail.nav.next', { name: next.name }) : undefined}
            onClick={() => next && navigate(`/services/${next.id}`)}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

const NO_SERVICES: Service[] = [];

/** The breadcrumb and the heading: name, check, state and the actions. */
export function DetailHeading({
  screen,
  services = NO_SERVICES,
}: {
  screen: ServiceDetailView;
  services?: Service[];
}) {
  const { service, setScheduling, setReporting, monitor, view, state } = screen;
  return (
    <>
      <DetailBreadcrumb screen={screen} services={services} />

      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="grid size-13 shrink-0 place-items-center rounded-xl bg-muted text-xl font-semibold text-accent-text [&_img]:size-7 [&_svg]:size-6">
          <ServiceIcon icon={service.icon} name={service.name} />
        </span>
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-3xl leading-tight font-semibold tracking-tight">
            <span className="min-w-0 break-words">{service.name}</span>
            <Badge variant="outline" className="font-mono text-[11px] uppercase">
              {service.checkType ?? 'http'}
            </Badge>
          </h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-mono text-sm break-all text-muted-foreground">
              {t('detail.meta', {
                host: hostOf(service.url),
                seconds: service.checkInterval ?? 60,
              })}
              {monitor && monitor.failureThreshold > 1 && (
                <> · {t('detail.meta.failures', { count: monitor.failureThreshold })}</>
              )}
            </p>
            <CopyButton
              iconOnly
              variant="ghost"
              text={service.url}
              label={t('detail.copyUrl')}
              doneLabel={t('detail.copyUrlDone')}
              className="size-7 shrink-0"
            />
          </div>
        </div>
        <StatusLight state={state} blocked={view.blocked} label={view.label} />
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button
            variant="outline"
            aria-label={t('incident.report.actionFor', { name: service.name })}
            onClick={() => setReporting(true)}
          >
            {t('incident.report.action')}
          </Button>
          <Button variant="outline" onClick={() => setScheduling(true)}>
            {t('maint.schedule')}
          </Button>
        </div>
      </header>
    </>
  );
}

/** The incident that is open now: since when, why and how many checks failed. */
export function LiveIncident({ screen }: { screen: ServiceDetailView }) {
  const { incident, now } = screen;
  if (!incident) return null;
  return (
    <section
      aria-label={t('detail.live.title')}
      className="flex flex-wrap items-center gap-x-6 gap-y-1.5 rounded-xl border border-destructive/50 bg-destructive/14 px-4 py-3.5"
    >
      <b className="text-destructive">{t('detail.live.title')}</b>
      <span>
        {t('detail.live.since', {
          time: formatTime(incident.startedAt),
          duration: formatDuration(now - incident.startedAt),
        })}
      </span>
      <span className="font-mono">{reasonText(incident.reason, incident.httpStatus)}</span>
      <span className="text-muted-foreground">
        {t('detail.live.checks', { count: incident.failedChecks })}
      </span>
    </section>
  );
}
