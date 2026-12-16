import { PrivacySettings } from './PrivacySettings';
import { ShortcutSettings } from './ShortcutSettings';
import { WidgetSettings } from './WidgetSettings';

/** What is seen without opening the app. */
export function HomeScreenSettings() {
  return (
    <>
      <WidgetSettings />
      <ShortcutSettings />
      <PrivacySettings />
    </>
  );
}
