import { toast } from 'sonner';
import { Switch } from '@homora/ui/switch';
import { SettingRow, SettingsGroup } from '@/features/settings/setting-row';
import { t } from '@/i18n';
import { useOnboarding } from './use-onboarding';

/** Brings the Getting started checklist back after it was hidden, or hides it. */
export function OnboardingSettings() {
  const { state, setDismissed } = useOnboarding();
  return (
    <SettingsGroup id="onboarding-settings" title={t('onboarding.settings.title')}>
      <SettingRow
        htmlFor="onboarding-show"
        label={t('onboarding.settings.show')}
        description={t('onboarding.settings.showHint')}
      >
        <Switch
          id="onboarding-show"
          checked={state ? !state.dismissed : false}
          disabled={!state}
          onCheckedChange={(show) =>
            void setDismissed(!show).catch((error: unknown) =>
              toast.error(error instanceof Error ? error.message : t('onboarding.saveError')),
            )
          }
        />
      </SettingRow>
    </SettingsGroup>
  );
}
