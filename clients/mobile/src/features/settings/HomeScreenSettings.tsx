import { PrivacySettings } from './PrivacySettings';
import { WidgetSettings } from './WidgetSettings';

/** What is seen without opening the app. */
export function HomeScreenSettings() {
  return (
    <>
      <WidgetSettings />
      <PrivacySettings />
    </>
  );
}
