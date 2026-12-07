import { useEffect, useState } from 'react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect } from '@homora/ui/form-select';
import { Input } from '@homora/ui/input';
import { SelectItem } from '@homora/ui/select';
import { Spinner } from '@homora/ui/spinner';
import { useWidgetHost } from '../../../ui/host.js';
import type { WeatherProviderId, WeatherProviderSummary } from '../../../weather.js';
import type { WeatherConfig } from '../definition.js';

const FALLBACK_PROVIDERS: WeatherProviderSummary[] = [
  {
    id: 'open-meteo',
    label: 'Open-Meteo',
    requiresApiKey: false,
    configured: true,
    attribution: 'Open-Meteo (CC BY 4.0)',
  },
  {
    id: 'openweathermap',
    label: 'OpenWeatherMap',
    requiresApiKey: true,
    configured: false,
    attribution: 'OpenWeatherMap',
  },
];

/** The weather provider, and for one that needs it the key to read from it. */
export function WeatherProviderFields({
  config,
  onChange,
}: {
  config: WeatherConfig;
  onChange: (next: WeatherConfig) => void;
}) {
  const { t, weather } = useWidgetHost();
  const [providers, setProviders] = useState<WeatherProviderSummary[]>(FALLBACK_PROVIDERS);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiKeyBusy, setApiKeyBusy] = useState(false);
  const [apiKeyMessage, setApiKeyMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!weather?.listProviders) return;
    const controller = new AbortController();
    weather
      .listProviders(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted && list.length > 0) setProviders(list);
        return null;
      })
      .catch(() => {
        // Keep fallback provider list on transient failure.
      });
    return () => controller.abort();
  }, [weather]);

  const selectedProvider = providers.find((item) => item.id === config.provider) ?? providers[0];

  const handleSaveApiKey = async () => {
    if (!weather?.saveApiKey || !apiKeyInput.trim()) return;
    setApiKeyBusy(true);
    setApiKeyMessage(null);
    try {
      const updated = await weather.saveApiKey(config.provider, apiKeyInput.trim());
      setProviders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setApiKeyInput('');
      setApiKeyMessage({ type: 'ok', text: t('weatherWidget.apiKeySaved') });
    } catch {
      setApiKeyMessage({ type: 'error', text: t('weatherWidget.apiKeyError') });
    } finally {
      setApiKeyBusy(false);
    }
  };

  const handleClearApiKey = async () => {
    if (!weather?.clearApiKey) return;
    setApiKeyBusy(true);
    setApiKeyMessage(null);
    try {
      await weather.clearApiKey(config.provider);
      setProviders((prev) =>
        prev.map((item) =>
          item.id === config.provider ? { ...item, configured: !item.requiresApiKey } : item,
        ),
      );
      setApiKeyMessage({ type: 'ok', text: t('weatherWidget.apiKeyCleared') });
    } catch {
      setApiKeyMessage({ type: 'error', text: t('weatherWidget.apiKeyError') });
    } finally {
      setApiKeyBusy(false);
    }
  };

  return (
    <>
      <Field>
        <FieldLabel htmlFor="weather-provider">{t('weatherWidget.provider')}</FieldLabel>
        <FormSelect
          id="weather-provider"
          aria-label={t('weatherWidget.provider')}
          value={config.provider}
          onChange={(event) => {
            setApiKeyMessage(null);
            onChange({ ...config, provider: event.target.value as WeatherProviderId });
          }}
        >
          {providers.map((item) => (
            <SelectItem key={item.id} value={`homora-option:${item.id}`}>
              {item.label}
            </SelectItem>
          ))}
        </FormSelect>
        {selectedProvider && (
          <div className="flex items-center gap-2 pt-1">
            <Badge variant={selectedProvider.configured ? 'secondary' : 'outline'}>
              {selectedProvider.requiresApiKey
                ? selectedProvider.configured
                  ? t('weatherWidget.providerConfigured')
                  : t('weatherWidget.providerNeedsKey')
                : t('weatherWidget.providerKeyless')}
            </Badge>
          </div>
        )}
      </Field>

      {selectedProvider?.requiresApiKey && (
        <Field>
          <FieldLabel htmlFor="weather-api-key">{t('weatherWidget.apiKey')}</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="weather-api-key"
              type="password"
              autoComplete="off"
              value={apiKeyInput}
              placeholder={t('weatherWidget.apiKeyPlaceholder')}
              onChange={(event) => setApiKeyInput(event.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={apiKeyBusy || !apiKeyInput.trim() || !weather?.saveApiKey}
              onClick={() => void handleSaveApiKey()}
            >
              {apiKeyBusy && <Spinner data-icon="inline-start" />}
              {t('weatherWidget.saveApiKey')}
            </Button>
            {selectedProvider.configured && weather?.clearApiKey && (
              <Button
                type="button"
                variant="outline"
                disabled={apiKeyBusy}
                onClick={() => void handleClearApiKey()}
              >
                {t('weatherWidget.clearApiKey')}
              </Button>
            )}
          </div>
          <FieldDescription>{t('weatherWidget.apiKeyHint')}</FieldDescription>
          {apiKeyMessage && (
            <p
              role={apiKeyMessage.type === 'error' ? 'alert' : 'status'}
              className={
                apiKeyMessage.type === 'error'
                  ? 'text-xs text-destructive'
                  : 'text-xs text-muted-foreground'
              }
            >
              {apiKeyMessage.text}
            </p>
          )}
        </Field>
      )}
    </>
  );
}
