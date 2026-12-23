import { t } from '../../i18n/i18n';
import { NotificationSettings } from '../notifications/NotificationSettings';
import { ProposalNotificationSettings } from '../notifications/ProposalNotificationSettings';
import { SettingsSection } from './SettingsSection';

/** Notification choices, as a section of the settings screen. */
export function NotificationSettingsSection() {
  return (
    <SettingsSection title={t('notifications')}>
      <NotificationSettings />
      <ProposalNotificationSettings />
    </SettingsSection>
  );
}
