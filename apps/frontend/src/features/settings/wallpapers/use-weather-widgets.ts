import { pageWidgets } from '@homora/contracts';
import { resolveWidget } from '@homora/integrations';
import { isWeatherSource } from '@homora/widgets';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

/** The widgets whose readings a schedule can use. */
export function useWeatherWidgets() {
  return (useApiQuery(pageWidgets.list).data ?? [])
    .filter((widget) => isWeatherSource(resolveWidget(widget.type)?.source ?? null))
    .map((widget) => ({
      id: widget.id,
      name: widget.name || t('wallpapers.weatherWidget', { number: widget.id }),
    }));
}
