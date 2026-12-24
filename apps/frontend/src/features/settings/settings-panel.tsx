import { t } from '@/i18n';
import { AlertsSettings } from './notifications/index';
import { DeviceSettings } from './devices/index';
import { InstallationPages } from './pages';
import { InterfaceSettings } from './interface/index';
import { PrivacySettings } from './privacy/index';
import type { SettingsSection } from './sections';
import { TvSettings } from './tv/index';

/** The settings subpages that belong to this domain; the others are placed by the page. */
export function SettingsPanel({
  section,
  onHomeChanged,
}: {
  section: SettingsSection;
  onHomeChanged: () => void | Promise<void>;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <p className="text-sm text-muted-foreground">{t('settings.scope.installation')}</p>
      <Section section={section} onHomeChanged={onHomeChanged} />
    </div>
  );
}

function Section({
  section,
  onHomeChanged,
}: {
  section: SettingsSection;
  onHomeChanged: () => void | Promise<void>;
}) {
  switch (section) {
    case 'visual':
      return <InterfaceSettings />;
    case 'pages':
      return <InstallationPages onChanged={onHomeChanged} />;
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
