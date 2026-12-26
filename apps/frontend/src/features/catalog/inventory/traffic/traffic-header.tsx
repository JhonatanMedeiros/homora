/** The source, the interface and period on screen, and what is wrong with the reading. */
import type { TrafficDevice, TrafficSource } from '@homora/contracts';
import { TRAFFIC_LIMITS, TRAFFIC_PERIODS, type TrafficPeriod } from '@homora/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { SourceStatus } from './traffic-source';
import { isWan } from './traffic-series';

const labelOf = ({ device, names }: TrafficDevice) =>
  names.length > 0 ? `${device} (${names.join(', ')})` : device;

type Props = {
  headingId: string;
  source: TrafficSource;
  readAt: number;
  device: TrafficDevice;
  onDevice: (device: string) => void;
  period: TrafficPeriod;
  onPeriod: (period: TrafficPeriod) => void;
  /** The history on screen could not be read again. */
  stale: boolean;
};

export function TrafficHeader(props: Props) {
  const { headingId, source, readAt, device, onDevice, period, onPeriod, stale } = props;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <CardTitle id={headingId} role="heading" aria-level={2} className="break-words">
            {source.name}
          </CardTitle>
          <FormSelect
            aria-label={t('nettraffic.interfaceNamed', { name: source.name })}
            value={device.device}
            onChange={(event) => onDevice(event.target.value)}
            className="w-auto max-w-full min-w-40"
          >
            {source.devices.map((item) => (
              <FormSelectOption key={item.device} value={item.device}>
                {labelOf(item)}
              </FormSelectOption>
            ))}
          </FormSelect>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={1}
          value={period}
          onValueChange={(value) => value && onPeriod(value as TrafficPeriod)}
          aria-label={t('nettraffic.periodNamed', { name: source.name })}
          className="max-w-full flex-wrap"
        >
          {TRAFFIC_PERIODS.map((item) => (
            <ToggleGroupItem key={item} value={item} className="pointer-coarse:h-11">
              {t(`nettraffic.period.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 empty:hidden">
        <SourceStatus source={source} readAt={readAt} problemsOnly />
        {isWan(device) ? (
          <p className="text-xs text-muted-foreground">{t('nettraffic.wan')}</p>
        ) : null}
        {source.truncated ? (
          <p role="status" className="text-xs text-muted-foreground">
            {t('nettraffic.truncated', { limit: String(TRAFFIC_LIMITS.devices) })}
          </p>
        ) : null}
        {source.recording && device.skipped ? (
          <p className="text-sm">{t(`nettraffic.skipped.${device.skipped}`)}</p>
        ) : null}
        {stale ? (
          <p role="alert" className="text-sm">
            {t('nettraffic.stale')}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
