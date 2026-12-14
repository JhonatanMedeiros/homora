import { AlertsSettings } from './alerts-settings';
import { DeviceSettings } from './device-settings';
import { HomeSettings } from './home-settings';
import { InterfaceSettings } from './interface-settings';
import type { SettingsSection } from './sections';
import { TopBarSettings } from './top-bar-settings';
import { TvSettings } from './tv/tv-settings';

/** The settings subpages that belong to this domain; the others are placed by the page. */
export function SettingsPanel({
  section,
  onHomeChanged,
}: {
  section: SettingsSection;
  onHomeChanged: () => void | Promise<void>;
}) {
  switch (section) {
    case 'appearance':
      return <InterfaceSettings />;
    case 'home':
      return <HomeSettings onChanged={onHomeChanged} />;
    case 'topbar':
      return <TopBarSettings />;
    case 'alerts':
      return <AlertsSettings />;
    case 'devices':
      return <DeviceSettings />;
    case 'tv':
      return <TvSettings />;
    default:
      return null;
  }
}
