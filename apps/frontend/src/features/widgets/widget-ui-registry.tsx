import { localWidgetUIs } from '@homora/widgets/ui-registry';
import { useClockPreferences } from '@/hooks/use-clock-preferences';
import { WidgetHost } from './widget-host';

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
