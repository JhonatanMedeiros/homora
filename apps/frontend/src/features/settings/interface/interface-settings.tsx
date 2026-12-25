import { isPlaygroundMode } from '@/lib/runtime-mode';
import { AdvancedSettings } from '../advanced-settings';
import { AppearanceSettings } from './appearance-settings';

/** Accent, background, themes and custom CSS. Shared by every device. */
export function InterfaceSettings() {
  return (
    <div className="flex flex-col gap-8">
      <AppearanceSettings />
      {!isPlaygroundMode() && <AdvancedSettings />}
    </div>
  );
}
