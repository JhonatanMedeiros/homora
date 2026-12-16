import { weather, type PageWidget } from '@homora/contracts';
import { getWidget } from '@homora/widgets/registry';
import { useApiQuery } from '@/lib/server-state';
import { formatNumber, tOr } from '@/i18n';
import { allows } from '../profiles/index';
import type { TvPrivacy } from '../profiles/index';
import { Panel } from './parts';

/** Temperature and sky, with the place only for a profile that asked for location. */
export function WeatherReading({ widget, privacy }: { widget: PageWidget; privacy: TvPrivacy }) {
  const config = getWidget('weather')!.parseConfig(widget.config) as {
    provider: string;
    unit: string;
    latitude: number;
    longitude: number;
    locationName: string;
  } | null;
  const { data } = useApiQuery(
    weather.forecast,
    {
      query: {
        provider: config?.provider,
        lat: config?.latitude ?? 0,
        lon: config?.longitude ?? 0,
        unit: config?.unit,
      },
    },
    { enabled: config !== null, refetchInterval: 15 * 60_000 },
  );
  if (!config || !data) return null;
  const location = allows(privacy, 'location') ? config.locationName || data.location.name : null;
  const condition = data.current.condition;
  return (
    <Panel>
      {location && <p className="text-sm text-muted-foreground">{location}</p>}
      <p className="text-4xl font-semibold tabular-nums">
        {formatNumber(Math.round(data.current.temperature))}°
      </p>
      <p className="text-muted-foreground">
        {tOr(`weatherWidget.condition.${condition}`, condition)}
      </p>
    </Panel>
  );
}
