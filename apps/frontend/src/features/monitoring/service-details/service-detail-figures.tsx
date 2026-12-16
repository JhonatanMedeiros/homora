import { formatNumber, t } from '@/i18n/index';
import { deltaPoints } from '@/features/monitoring/service-details/detail-view';
import { formatDuration } from '@/lib/failure-text';
import { Kpi } from '@/features/monitoring/service-details/detail-parts';
import { DAY, pct, deltaNote } from '@/features/monitoring/service-details/detail-format';

import { SPAN, type ServiceDetailView } from './service-detail-model';

type Period = ServiceDetailView['kpis'][number];

/** The availability of one period, against the one before it. */
export function PeriodKpi({
  screen,
  range: key,
  context,
}: {
  screen: ServiceDetailView;
  range: Period['range'];
  context: Period['context'];
}) {
  const { detail, measuredFor } = screen;
  const summary = detail.uptime[key];
  const value = summary?.uptimePct ?? null;
  // A period with a comparison has older checks than itself, so it is not short.
  const short =
    value !== null &&
    typeof summary?.previousUptimePct !== 'number' &&
    measuredFor !== null &&
    measuredFor < SPAN[key] * 0.9;
  const note: ReturnType<typeof deltaNote> = short
    ? {
        text: t('detail.kpi.measured', { duration: formatDuration(measuredFor) }),
        tone: undefined,
      }
    : deltaNote(deltaPoints(value, summary?.previousUptimePct), context);
  return (
    <Kpi
      label={t('detail.kpi.uptime', { range: t(`uptime.range.${key}`) })}
      value={summary ? (value === null ? t('uptime.none') : `${pct(value)}%`) : '…'}
      note={note.text ?? ' '}
      tone={note.tone ?? (value !== null && key === '24h' && value < 99 ? 'down' : undefined)}
    />
  );
}

/** The availability, latency and incident figures of each period. */
export function DetailFigures({ screen }: { screen: ServiceDetailView }) {
  const { detail, incidents, recentIncidents, mttr, measuredFor, clean, target, kpis, uptime90 } =
    screen;
  return (
    <dl
      aria-label={t('detail.kpi.label')}
      className="m-0 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3"
    >
      {kpis.map(({ range, context }) => (
        <PeriodKpi key={range} screen={screen} range={range} context={context} />
      ))}
      <Kpi
        label={t('detail.kpi.uptime', { range: '90 d' })}
        value={detail.insights ? (uptime90 === null ? t('uptime.none') : `${pct(uptime90)}%`) : '…'}
        note={
          uptime90 !== null && measuredFor !== null && measuredFor < 90 * DAY * 0.9
            ? t('detail.kpi.measured', { duration: formatDuration(measuredFor) })
            : typeof target === 'number'
              ? t('detail.kpi.target', { pct: formatNumber(target) })
              : ' '
        }
      />
      <Kpi
        label={t('detail.kpi.mttr')}
        value={incidents ? (mttr === null ? t('uptime.none') : formatDuration(mttr)) : '…'}
        note={
          incidents
            ? mttr === null
              ? t('detail.kpi.mttrNone')
              : recentIncidents.length === 1
                ? t('detail.kpi.incidents.one')
                : t('detail.kpi.incidents.other', { count: recentIncidents.length })
            : ' '
        }
      />
      <Kpi
        label={t('detail.kpi.longest')}
        value={clean ? formatDuration(clean.longest) : '…'}
        note={clean ? t('detail.kpi.current', { duration: formatDuration(clean.current) }) : ' '}
      />
    </dl>
  );
}
