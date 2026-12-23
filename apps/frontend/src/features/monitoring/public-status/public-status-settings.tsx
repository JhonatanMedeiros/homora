import { SectionTitle } from '@/components/section-title';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Badge } from '@homora/ui/badge';
import { Switch } from '@homora/ui/switch';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { PublicStatusAddress, PublicStatusBadges } from './public-status-address';
import { PublicStatusContentForm } from './public-status-content-form';
import { PublicStatusView } from './public-status-view';
import { t } from '@/i18n';
import { usePublicStatusSettings } from './use-public-status-settings';

/** Administrator controls for the public status page, with a preview of exactly what is exposed. */
export function PublicStatusSettings() {
  const {
    admin,
    title,
    setTitle,
    description,
    setDescription,
    message,
    setMessage,
    saving,
    update,
  } = usePublicStatusSettings();
  const address = `${window.location.origin}/status`;

  if (!admin) return null;
  const shared = admin.preview.services.length;
  const dirty = title !== admin.title || description !== (admin.description ?? '');
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="public-status-title" className="flex flex-col gap-3">
        <SectionTitle
          id="public-status-title"
          actions={
            <Badge variant={admin.enabled ? 'success' : 'secondary'}>
              {admin.enabled ? t('settings.public.status.on') : t('settings.public.status.off')}
            </Badge>
          }
        >
          {t('settings.public.title')}
        </SectionTitle>
        <p className="max-w-[65ch] text-sm text-muted-foreground">{t('settings.public.hint')}</p>
      </section>

      <SettingsGroup id="public-page" title={t('settings.public.pageTitle')}>
        <SettingRow
          htmlFor="public-status-enabled"
          label={t('settings.public.enable')}
          description={t('settings.public.enableHint')}
        >
          <Switch
            id="public-status-enabled"
            checked={admin.enabled}
            disabled={saving}
            onCheckedChange={(checked) => void update({ enabled: checked })}
          />
        </SettingRow>
        <PublicStatusAddress
          address={address}
          enabled={admin.enabled}
          onCopyFailed={() => setMessage({ kind: 'error', text: t('settings.public.copyFailed') })}
        />
      </SettingsGroup>

      <SettingsGroup id="public-content" title={t('settings.public.contentTitle')}>
        <PublicStatusContentForm
          title={title}
          description={description}
          saving={saving}
          dirty={dirty}
          onTitle={setTitle}
          onDescription={setDescription}
          onSave={() => void update({ title, description })}
        />
        <div className="flex flex-col gap-1 p-4">
          <p className="text-sm font-medium">{t('settings.public.shared', { count: shared })}</p>
          <p className="text-sm text-muted-foreground">{t('settings.public.sharedHint')}</p>
        </div>
      </SettingsGroup>

      <PublicStatusBadges
        badges={admin.badges ?? []}
        onCopyFailed={() => setMessage({ kind: 'error', text: t('settings.public.copyFailed') })}
      />

      <Alert>
        <AlertDescription>{t('settings.public.notice')}</AlertDescription>
      </Alert>

      <section aria-labelledby="public-preview" className="flex flex-col gap-3">
        <SectionTitle id="public-preview">{t('settings.public.previewTitle')}</SectionTitle>
        <p className="text-sm text-muted-foreground">{t('settings.public.previewHint')}</p>
        <div className="rounded-lg border p-4">
          {shared ? (
            <PublicStatusView data={admin.preview} />
          ) : (
            <p className="text-sm">{t('settings.public.previewEmpty')}</p>
          )}
        </div>
      </section>

      <div role="status" className="empty:hidden">
        {message && (
          <Alert variant={message.kind === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
