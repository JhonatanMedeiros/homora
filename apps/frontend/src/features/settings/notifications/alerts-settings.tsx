import { Link } from 'react-router';
import { t } from '@/i18n/index';
import { MonitoringSettings } from '../monitoring/index';
import { NotificationSettings } from './notification-settings';
import { AlertRestore } from './alert-restore';

/** Where alerts go and how new services are checked, on one page. */
export function AlertsSettings() {
  return (
    <div className="flex flex-col gap-8">
      <AlertRestore />
      <NotificationSettings />
      <MonitoringSettings />
      <p className="text-sm text-muted-foreground">
        <Link to="/manage/capacity" className="underline underline-offset-4">
          {t('capacitySettings.moved')}
        </Link>
      </p>
    </div>
  );
}
