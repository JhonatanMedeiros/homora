import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { useWidgetHost } from '../../../ui/host.js';
import type { WeatherUnit } from '../../../weather.js';
import { MAX_WEATHER_LOCATION_NAME_LENGTH, type WeatherConfig } from '../definition.js';
import { WeatherLocationFields } from './weather-location-fields.js';
import { WeatherProviderFields } from './weather-provider-fields.js';

export function Editor({
  config,
  onChange,
}: {
  config: WeatherConfig;
  onChange: (next: WeatherConfig) => void;
}) {
  const { t } = useWidgetHost();
  return (
    <>
      <WeatherProviderFields config={config} onChange={onChange} />

      <Field>
        <FieldLabel>{t('weatherWidget.unit')}</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={t('weatherWidget.unit')}
          value={config.unit}
          onValueChange={(value) => {
            if (value === 'metric' || value === 'imperial') {
              onChange({ ...config, unit: value as WeatherUnit });
            }
          }}
        >
          <ToggleGroupItem value="metric">{t('weatherWidget.unitMetric')}</ToggleGroupItem>
          <ToggleGroupItem value="imperial">{t('weatherWidget.unitImperial')}</ToggleGroupItem>
        </ToggleGroup>
      </Field>

      <WeatherLocationFields config={config} onChange={onChange} />

      <Field>
        <FieldLabel htmlFor="weather-location-name">{t('weatherWidget.locationName')}</FieldLabel>
        <Input
          id="weather-location-name"
          maxLength={MAX_WEATHER_LOCATION_NAME_LENGTH}
          value={config.locationName}
          placeholder={t('weatherWidget.locationNamePlaceholder')}
          onChange={(event) => onChange({ ...config, locationName: event.target.value })}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor="weather-latitude">{t('weatherWidget.latitude')}</FieldLabel>
          <Input
            id="weather-latitude"
            type="number"
            step="any"
            min={-90}
            max={90}
            value={config.latitude ?? ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange({ ...config, latitude: null });
                return;
              }
              const parsed = Number(raw);
              onChange({
                ...config,
                latitude: Number.isFinite(parsed) ? parsed : null,
              });
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="weather-longitude">{t('weatherWidget.longitude')}</FieldLabel>
          <Input
            id="weather-longitude"
            type="number"
            step="any"
            min={-180}
            max={180}
            value={config.longitude ?? ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange({ ...config, longitude: null });
                return;
              }
              const parsed = Number(raw);
              onChange({
                ...config,
                longitude: Number.isFinite(parsed) ? parsed : null,
              });
            }}
          />
        </Field>
      </div>
      <FieldDescription>{t('weatherWidget.coordinatesHint')}</FieldDescription>
    </>
  );
}
