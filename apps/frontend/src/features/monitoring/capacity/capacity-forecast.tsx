import { capacity } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, getLocale, t, type MessageKey } from '@/i18n/index';

const reasonKey: Record<
  'insufficient' | 'stale' | 'resized' | 'reset' | 'no-growth' | 'uncertain' | 'beyond-horizon',
  MessageKey
> = {
  insufficient: 'capacitySettings.forecastInsufficient',
  stale: 'capacitySettings.forecastStale',
  resized: 'capacitySettings.forecastResized',
  reset: 'capacitySettings.forecastReset',
  'no-growth': 'capacitySettings.forecastNoGrowth',
  uncertain: 'capacitySettings.forecastUncertain',
  'beyond-horizon': 'capacitySettings.forecastHorizon',
};
export function CapacityForecast({ id }: { id: string }) {
  const forecast = useApiQuery(capacity.forecast, { params: { id } });
  const number = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 });
  return (
    <div className="flex flex-col gap-1 text-sm">
      <h4 className="font-medium">{t('capacitySettings.forecast')}</h4>
      {forecast.isPending ? (
        <p role="status">{t('capacity.loading')}</p>
      ) : forecast.isError ? (
        <p role="alert">{t('capacity.error')}</p>
      ) : forecast.data?.status === 'estimated' ? (
        <>
          <p>
            {t('capacitySettings.forecastRange', {
              estimate: formatDateTime(forecast.data.estimateAt),
              lower: formatDateTime(forecast.data.lowerAt),
              upper: formatDateTime(forecast.data.upperAt),
              coverage: number.format(forecast.data.coverage * 100),
            })}
          </p>
          <p className="text-muted-foreground">{t('capacitySettings.forecastHint')}</p>
        </>
      ) : (
        forecast.data && (
          <p>
            {t('capacitySettings.forecastUnavailable', {
              reason: t(reasonKey[forecast.data.reason]),
            })}
          </p>
        )
      )}
    </div>
  );
}
