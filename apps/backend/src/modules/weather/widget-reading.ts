import { resolveWidget } from '@homora/integrations';
import { isWeatherSource, type WeatherProviderId, type WeatherUnit } from '@homora/widgets';
import type { createWeatherService } from './service.js';

type StoredWidget = { type: string; config: string };
/** A weather widget config the registry accepted. */
type Place = {
  provider: WeatherProviderId;
  unit: WeatherUnit;
  latitude: number;
  longitude: number;
};

/**
 * What the weather widget `id` last fetched, for something that only wants to look: it never calls
 * a provider, and the place stays on the server.
 */
export function createWidgetReading(
  weather: Pick<ReturnType<typeof createWeatherService>, 'peek'>,
  widget: (id: number) => StoredWidget | undefined,
) {
  return (id: number) => {
    const stored = widget(id);
    const definition = stored && resolveWidget(stored.type);
    if (!definition || !isWeatherSource(definition.source)) return null;
    let config;
    try {
      config = definition.parseConfig(JSON.parse(stored.config)) as Place | null;
    } catch {
      return null;
    }
    if (!config) return null;
    const { provider, unit, latitude, longitude } = config;
    return weather.peek({ provider, unit, latitude, longitude });
  };
}
