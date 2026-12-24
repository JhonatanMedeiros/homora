/** What one interface of a source moved in a period. */
import { useId, useState } from 'react';
import { networkTrafficRoutes, type TrafficDevice, type TrafficSource } from '@homora/contracts';
import { TRAFFIC_PERIODS, type TrafficPeriod } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { Measured } from './traffic-measured';

const isWan = (device: TrafficDevice) => device.names.some((name) => name.startsWith('wan'));

const labelOf = ({ device, names }: TrafficDevice) =>
  names.length > 0 ? `${device} (${names.join(', ')})` : device;

export function TrafficHistoryPanel({ source }: { source: TrafficSource }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [period, setPeriod] = useState<TrafficPeriod>('24h');
  const id = useId();
  const { devices } = source;
  const device =
    devices.find((item) => item.device === chosen) ??
    devices.find((item) => isWan(item)) ??
    devices[0]!;
  const history = useApiQuery(
    networkTrafficRoutes.history,
    { query: { connectionId: source.connectionId, device: device.device, period } },
    { refetchInterval: 30_000 },
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field className="w-full sm:w-64">
          <FieldLabel htmlFor={id}>{t('nettraffic.interface')}</FieldLabel>
          <FormSelect
            id={id}
            aria-label={t('nettraffic.interfaceNamed', { name: source.name })}
            value={device.device}
            onChange={(event) => setChosen(event.target.value)}
          >
            {devices.map((item) => (
              <FormSelectOption key={item.device} value={item.device}>
                {labelOf(item)}
              </FormSelectOption>
            ))}
          </FormSelect>
        </Field>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={1}
          value={period}
          onValueChange={(value) => value && setPeriod(value as TrafficPeriod)}
          aria-label={t('nettraffic.periodNamed', { name: source.name })}
          className="max-w-full flex-wrap"
        >
          {TRAFFIC_PERIODS.map((item) => (
            <ToggleGroupItem key={item} value={item} className="pointer-coarse:h-11">
              {t(`nettraffic.period.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {isWan(device) ? (
        <p className="text-xs text-muted-foreground">{t('nettraffic.wan')}</p>
      ) : null}
      {source.recording && device.skipped ? (
        <p className="text-sm">{t(`nettraffic.skipped.${device.skipped}`)}</p>
      ) : null}
      {history.data && history.isError ? (
        <p role="alert" className="text-sm">
          {t('nettraffic.stale')}
        </p>
      ) : null}
      <Loaded query={history} failure={t('nettraffic.historyError')}>
        {(data) => <Measured history={data} />}
      </Loaded>
    </div>
  );
}
