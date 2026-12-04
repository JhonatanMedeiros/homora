import { localWidgetTypes, type LocalWidgetType } from '@homora/widgets/registry';
import { localWidgetUIs } from '@homora/widgets/ui-registry';
import type { WidgetUI } from '@homora/widgets/ui';

/** The interface of a local widget type, or undefined for an unknown one. */
export function getWidgetUI(type: string): WidgetUI | undefined {
  return Object.hasOwn(localWidgetUIs, type) ? localWidgetUIs[type as LocalWidgetType] : undefined;
}

/** Every local widget type with its interface, in registry order. */
export function listWidgetUI(): [string, WidgetUI][] {
  return localWidgetTypes.map((type) => [type, localWidgetUIs[type]]);
}
