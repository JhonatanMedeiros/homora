/** What the connection and the counters of a source say about one device. */
import type { NetworkDeviceDetail } from '@homora/contracts';
import { formatBytes } from '@/lib/data-units';
import { formatNumber, t } from '@/i18n';
import { Details, Section } from '../section';
import { Absent, DeviceRate, SignalBars, Sparkline } from './device-figures';
import { bandName } from './device-text';

export function DeviceUsageSection({ device }: { device: NetworkDeviceDetail }) {
  const { connection, usage } = device;
  if (!connection && !usage)
    return (
      <Section title={t('netdev.usage')}>
        <p className="text-sm text-muted-foreground">{t('netdev.usageNone')}</p>
      </Section>
    );
  const accessPoint = connection
    ? [connection.accessPoint, connection.band ? bandName(connection.band) : null]
        .filter(Boolean)
        .join(' · ')
    : '';
  return (
    <Section title={t('netdev.usage')}>
      <Details
        items={[
          [t('netdev.col.where'), accessPoint],
          [t('netdev.col.signal'), <SignalBars key="signal" connection={connection} />],
          [t('netdev.col.rate'), <DeviceRate key="rate" usage={usage} />],
          [
            t('netdev.col.hour'),
            <Sparkline key="hour" usage={usage} className="h-10 w-full max-w-60" />,
          ],
          [
            t('netdev.col.day'),
            usage ? (
              <span key="day" className="font-mono tabular-nums">
                {t('netdev.dayBoth', {
                  down: formatBytes(usage.dayDownloadBytes),
                  up: formatBytes(usage.dayUploadBytes),
                })}
              </span>
            ) : (
              <Absent key="day" label={t('netdev.notMeasured')} />
            ),
          ],
        ]}
      />
      {usage ? (
        <p className="text-xs text-muted-foreground">
          {t('netdev.usageSource', {
            source: usage.source.name,
            hours: formatNumber(usage.dayCoveredMs / 3_600_000, { maximumFractionDigits: 1 }),
          })}
        </p>
      ) : null}
    </Section>
  );
}
