import { CapacitySettings } from './capacity-settings';
import { MonitoringSettings } from './monitoring-settings';
import { NotificationSettings } from './notification-settings';
import { AlertRestore } from './alert-restore';

/** Where alerts go and how new services are checked, on one page. */
export function AlertsSettings() {
  return (
    <div className="flex flex-col gap-8">
      <AlertRestore />
      <NotificationSettings />
      <MonitoringSettings />
      <CapacitySettings />
    </div>
  );
}
