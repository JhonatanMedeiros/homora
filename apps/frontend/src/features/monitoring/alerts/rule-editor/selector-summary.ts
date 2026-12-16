import type { AlertRoutingRule } from '@homora/contracts';
import { t } from '@/i18n/index';
import { alertEventLabel } from '../alert-labels';
import type { SelectorOption } from './selector-fields';

function resolve(ids: number[], options: SelectorOption[]) {
  return ids.map((id) => options.find((option) => option.id === id)?.name ?? `#${id}`).join(', ');
}

export function selectorSummary(
  selector: AlertRoutingRule['selector'],
  monitors: SelectorOption[],
  groups: SelectorOption[],
) {
  return [
    selector.monitorIds?.length
      ? t('alertCenter.silence.ids', {
          kind: t('alertCenter.silence.monitors'),
          values: resolve(selector.monitorIds, monitors),
        })
      : null,
    selector.groupIds?.length
      ? t('alertCenter.silence.ids', {
          kind: t('alertCenter.silence.groups'),
          values: resolve(selector.groupIds, groups),
        })
      : null,
    selector.eventTypes?.length
      ? t('alertCenter.silence.ids', {
          kind: t('alertCenter.silence.events'),
          values: selector.eventTypes.map(alertEventLabel).join(', '),
        })
      : null,
    selector.severities?.length
      ? t('alertCenter.silence.ids', {
          kind: t('alertCenter.silence.severities'),
          values: selector.severities.map((value) => t(`alertCenter.severity.${value}`)).join(', '),
        })
      : null,
  ].filter((value): value is string => value !== null);
}
