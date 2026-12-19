import { AlertsSettings } from './notifications/index';
import { DeviceSettings } from './devices/index';
import { HomeSettings } from './pages/index';
import { InterfaceSettings } from './interface/index';
import { PrivacySettings } from './privacy/index';
import type { SettingsSection } from './sections';
import { TopBarSettings } from './interface/index';
import { TvSettings } from './tv/index';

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
    case 'privacy':
      return <PrivacySettings />;
    case 'tv':
      return <TvSettings />;
    default:
      return null;
  }
}
