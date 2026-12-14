import { formatDuration } from '@/lib/failure-text';
import { formatNumber, t } from '@/i18n';
import type { ScreenProps } from './screen-props';
import { Block, MonitorRow, Panel, Subheading } from './parts';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <Panel>
      <Subheading>{label}</Subheading>
      <p className="text-3xl font-semibold tabular-nums">{value}</p>
    </Panel>
  );
}

export function MonitoringScreen({ view }: ScreenProps) {
  const probes = view.monitors.filter((monitor) => monitor.kind === 'probe');
  const slowest = view.monitors
    .filter((monitor) => monitor.latencyMs !== null && monitor.name !== null)
    .sort((a, b) => b.latencyMs! - a.latencyMs!)
    .slice(0, 5);
  const { stats } = view;
  return (
    <>
      {stats && (
        <>
          <Figure
            label={t('tv.monitoring.availability')}
            value={
              stats.sla.actualPct === null
                ? t('tv.monitoring.noData')
                : `${formatNumber(stats.sla.actualPct, { maximumFractionDigits: 2 })}%`
            }
          />
          <Figure label={t('tv.monitoring.incidents')} value={formatNumber(stats.incidents7d)} />
          <Figure
            label={t('tv.monitoring.recovery')}
            value={stats.mttrMs === null ? t('tv.monitoring.noData') : formatDuration(stats.mttrMs)}
          />
        </>
      )}
      {probes.some((probe) => probe.name !== null) && (
        <>
          <Block className="mb-0 break-after-avoid">
            <Subheading>{t('tv.monitoring.probes')}</Subheading>
          </Block>
          {probes.map((probe) => (
            <MonitorRow key={probe.id} monitor={probe} />
          ))}
        </>
      )}
      {slowest.length > 0 && (
        <>
          <Block className="mb-0 break-after-avoid">
            <Subheading>{t('tv.monitoring.slowest')}</Subheading>
          </Block>
          {slowest.map((monitor) => (
            <MonitorRow key={monitor.id} monitor={monitor} />
          ))}
        </>
      )}
      {!stats && probes.length === 0 && slowest.length === 0 && (
        <Panel>
          <p className="text-muted-foreground">{t('tv.monitoring.nothing')}</p>
        </Panel>
      )}
    </>
  );
}
