import { t } from '../../i18n/i18n';
import { ServerSettings } from '../connection/ServerSettings';
import { SettingsSection } from './SettingsSection';
import { ReviewSettings } from './ReviewSettings';

/** The saved servers, as a section of the settings screen. */
export function ServerSettingsSection() {
  return (
    <>
      <SettingsSection title={t('servers')}>
        <ServerSettings />
      </SettingsSection>
      <ReviewSettings />
    </>
  );
}
