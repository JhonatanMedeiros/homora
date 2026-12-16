import { SummaryStrip, type SummaryItem } from '@/components/summary-strip';
import { t } from '@/i18n/index';
import { healthOf, type Connection, type IntegrationWidget } from './connection-model';

/** How many connections work and how many need a look, at a glance in one line. */
export function ConnectionsSummary({
  items,
  widgets,
}: {
  items: Connection[];
  widgets: IntegrationWidget[];
}) {
  const working = items.filter((item) => healthOf(item) === 'ok').length;
  const attention = items.filter((item) => healthOf(item) === 'failed').length;
  const untested = items.length - working - attention;
  const stats: SummaryItem[] = [
    { label: t('connections.summary.total'), value: items.length },
    {
      label: t('connections.summary.working'),
      value: working,
      tone: working > 0 ? 'success' : 'muted',
    },
    {
      label: t('connections.summary.attention'),
      value: attention,
      tone: attention > 0 ? 'destructive' : 'muted',
    },
    ...(untested > 0
      ? [{ label: t('connections.summary.untested'), value: untested, tone: 'muted' as const }]
      : []),
    {
      label: t('connections.summary.widgets'),
      value: widgets.length,
      tone: widgets.length === 0 ? 'muted' : 'default',
    },
  ];
  return <SummaryStrip items={stats} />;
}
