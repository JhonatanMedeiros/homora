import { useState } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { useWidgetHost } from '../../../ui/host.js';
import type { WeatherLocationResult } from '../../../weather.js';
import {
  MAX_WEATHER_LOCATION_NAME_LENGTH,
  parseWeatherCoordinate,
  type WeatherConfig,
} from '../definition.js';

function keyedPlaces(results: readonly WeatherLocationResult[]) {
  const seen = new Map<string, number>();
  return results.map((result) => {
    const base = [
      result.name,
      result.region ?? '',
      result.country ?? '',
      result.latitude,
      result.longitude,
      result.timezone ?? '',
    ].join('\n');
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { result, key: count === 1 ? base : `${base}#${count}` };
  });
}

function isSecureGeolocationAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext === true &&
    typeof navigator !== 'undefined' &&
    typeof navigator.geolocation?.getCurrentPosition === 'function'
  );
}

/** Finding the place by name or by asking the browser where it is. */
export function WeatherLocationFields({
  config,
  onChange,
}: {
  config: WeatherConfig;
  onChange: (next: WeatherConfig) => void;
}) {
  const { t, weather } = useWidgetHost();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchResults, setSearchResults] = useState<WeatherLocationResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (query.length < 2 || !weather?.geocode) return;
    setSearchBusy(true);
    setSearchError(null);
    try {
      const response = await weather.geocode(
        { provider: config.provider, query, limit: 5 },
        new AbortController().signal,
      );
      setSearchResults(response.results);
    } catch {
      setSearchResults(null);
      setSearchError(t('weatherWidget.searchFailed'));
    } finally {
      setSearchBusy(false);
    }
  };

  const handleSelectLocation = (result: WeatherLocationResult) => {
    onChange({
      ...config,
      latitude: parseWeatherCoordinate(result.latitude, -90, 90),
      longitude: parseWeatherCoordinate(result.longitude, -180, 180),
      locationName: result.name.slice(0, MAX_WEATHER_LOCATION_NAME_LENGTH),
    });
    setSearchResults(null);
  };

  const handleUseCurrentLocation = () => {
    if (!isSecureGeolocationAvailable()) return;
    setGeoBusy(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoBusy(false);
        onChange({
          ...config,
          latitude: parseWeatherCoordinate(position.coords.latitude, -90, 90),
          longitude: parseWeatherCoordinate(position.coords.longitude, -180, 180),
        });
      },
      () => {
        setGeoBusy(false);
        setGeoError(t('weatherWidget.geolocationFailed'));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  };

  const showGeolocation = isSecureGeolocationAvailable();

  return (
    <Field>
      <FieldLabel htmlFor="weather-city-search">{t('weatherWidget.citySearch')}</FieldLabel>
      <div className="flex gap-2">
        <Input
          id="weather-city-search"
          type="search"
          value={searchQuery}
          placeholder={t('weatherWidget.citySearchPlaceholder')}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void handleSearch();
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={searchBusy || searchQuery.trim().length < 2 || !weather?.geocode}
          onClick={() => void handleSearch()}
        >
          {searchBusy ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Search aria-hidden="true" className="size-4" />
          )}
          {t('weatherWidget.search')}
        </Button>
      </div>

      {searchError && (
        <p role="alert" className="text-xs text-destructive">
          {searchError}
        </p>
      )}

      {searchResults && (
        <div className="flex flex-col gap-1 pt-1">
          {searchResults.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('weatherWidget.searchNoResults')}</p>
          ) : (
            keyedPlaces(searchResults).map(({ result, key }) => {
              const detail = [result.region, result.country].filter(Boolean).join(', ');
              return (
                <Button
                  key={key}
                  type="button"
                  variant="outline"
                  className="h-auto justify-between px-3 py-2 text-left"
                  onClick={() => handleSelectLocation(result)}
                >
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{result.name}</span>
                    {detail && <span className="text-muted-foreground"> · {detail}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {result.latitude.toFixed(2)}, {result.longitude.toFixed(2)}
                  </span>
                </Button>
              );
            })
          )}
        </div>
      )}

      {showGeolocation && (
        <div className="pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={geoBusy}
            onClick={handleUseCurrentLocation}
          >
            {geoBusy ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <LocateFixed aria-hidden="true" className="size-4" />
            )}
            {t('weatherWidget.useMyLocation')}
          </Button>
          {geoError && (
            <p role="alert" className="pt-1 text-xs text-destructive">
              {geoError}
            </p>
          )}
        </div>
      )}
    </Field>
  );
}
