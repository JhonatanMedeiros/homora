import { OfflineSettings } from './OfflineSettings';
import { PrivacySettings } from './PrivacySettings';
import { ShortcutSettings } from './ShortcutSettings';
import { WidgetSettings } from './WidgetSettings';

/** What the phone shows or keeps on its own: outside the app, and without a connection. */
export function DeviceSettings() {
  return (
    <>
      <WidgetSettings />
      <ShortcutSettings />
      <PrivacySettings />
      <OfflineSettings />
    </>
  );
}
