import { localWidgetTypes, type LocalWidgetType } from '@homora/widgets/registry';
import { localWidgetUIs } from '@homora/widgets/ui-registry';
import type { WidgetUI } from '@homora/widgets/ui';
import { useClockPreferences } from '@/hooks/use-clock-preferences';
import { WidgetHost } from './widget-host';

export function getWidgetUI(type: string): WidgetUI | undefined {
  return Object.hasOwn(localWidgetUIs, type) ? localWidgetUIs[type as LocalWidgetType] : undefined;
}

export function listWidgetUI(): [string, WidgetUI][] {
  return localWidgetTypes.map((type) => [type, localWidgetUIs[type]]);
}

/** The registry binds the top-bar slot to the clock module and its browser-local preferences. */
export function TopBarWidget() {
  const config = useClockPreferences();
  const View = localWidgetUIs.clock.View;
  return (
    <WidgetHost>
      <View config={config} />
    </WidgetHost>
  );
}
