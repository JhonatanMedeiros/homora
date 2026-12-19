import { telemetry } from '@homora/contracts';
import { Switch } from '@homora/ui/switch';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { api, apiErrorText } from '@/lib/api-client';
import { useApiMutation, useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';

/** What leaves this installation: nothing, unless error reports are turned on here. */
export function PrivacySettings() {
  const status = useApiQuery(telemetry.read);
  const save = useApiMutation(
    (enabled: boolean) => api.request(telemetry.save, { body: { enabled } }),
    { invalidates: [telemetry.read] },
  );
  const data = status.data;
  return (
    <SettingsGroup id="ui-privacy" title={t('privacy.title')} hint={t('privacy.hint')}>
      <SettingRow
        htmlFor="privacy-errors"
        label={t('privacy.errors')}
        description={t('privacy.errorsHint')}
      >
        <Switch
          id="privacy-errors"
          checked={data?.enabled ?? false}
          disabled={!data?.available || data.blocked || save.isPending}
          onCheckedChange={(enabled) => save.mutate(enabled)}
        />
      </SettingRow>
      {data && (!data.available || data.blocked) && (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          {t(data.available ? 'privacy.blocked' : 'privacy.unavailable')}
        </p>
      )}
      {(status.isError || save.isError) && (
        <p role="alert" className="p-4 text-sm text-destructive">
          {apiErrorText(status.error ?? save.error, t('error.unexpected'))}
        </p>
      )}
    </SettingsGroup>
  );
}
