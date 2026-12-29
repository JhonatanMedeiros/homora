import { averageUptime } from '@/features/monitoring/availability-figures';
import { HealthFigures } from '@/features/monitoring/health-figures';
import { t } from '@/i18n';
import type { SummaryView } from './summary-content';
import type { Drawing } from './summary-drawing';

/** Availability, incidents, recovery time and certificates of what is in scope. */
export const renderFigures: (drawing: Drawing) => SummaryView = ({
  sources,
  health,
  range,
  shows,
}) => ({
  fit: true,
  title: t('summaryWidgets.figures'),
  node: (
    <section aria-label={t('homeview.figures')}>
      <HealthFigures
        shows={shows}
        average={averageUptime(health.entries, sources.uptime)}
        monitored={health.entries.length - health.summary.blocked}
        range={range}
        overview={sources.overview}
        certs={health.summary.certs}
      />
    </section>
  ),
});
