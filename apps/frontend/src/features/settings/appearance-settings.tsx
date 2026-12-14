import { SettingsGroup } from '@/components/setting-row';
import { t } from '@/i18n';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { AppearanceAdvancedSettings } from './appearance-advanced-settings';
import { AppearanceColors } from './appearance-colors';
import { AppearanceEntries } from './appearance-entries';
import { AppearanceLoadFailed, ContrastProblems } from './appearance-notices';
import { AppearancePreview } from './appearance-preview';
import { AppearanceResetButton } from './appearance-reset-button';
import { AppearanceSaveBar } from './appearance-save-bar';
import { useAppearanceEditor } from './use-appearance-editor';

/** Accent, page background and card translucency, saved on the server for every device. */
export function AppearanceSettings() {
  const {
    saved,
    failed,
    phone,
    theme,
    draft,
    setDraft,
    hexText,
    setHexText,
    hexValid,
    candidate,
    problems,
    dirty,
    blocked,
    error,
    setError,
    patch,
    discard,
    busy,
    submit,
    send,
    dropImage,
    restore,
  } = useAppearanceEditor();

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <SettingsGroup
          id="ui-appearance-server"
          title={t('appearance.title')}
          actions={
            <AppearanceResetButton
              saved={saved}
              dirty={dirty}
              busy={busy !== null}
              resetting={busy === 'reset'}
              onReset={() => void restore()}
            />
          }
        >
          <p className="p-4 text-sm text-muted-foreground">{t('appearance.intro')}</p>
          {/* The wider editors need the server, which the Playground only simulates in part. */}
          {!isPlaygroundMode() && <AppearanceEntries />}
          {failed && <AppearanceLoadFailed />}

          <AppearanceColors
            draft={draft}
            hexText={hexText}
            hexValid={hexValid}
            theme={theme}
            onChange={patch}
            onHexChange={setHexText}
            onHexEdit={() => setError('')}
          />

          <AppearanceAdvancedSettings
            phone={phone}
            saved={saved}
            draft={draft}
            busy={busy !== null}
            imageBusy={busy === 'image'}
            onSend={(file) => void send(file)}
            onRemoveImage={() => void dropImage()}
            onChange={patch}
            onChangeImage={(change) =>
              setDraft((current) =>
                current.image ? { ...current, image: { ...current.image, ...change } } : current,
              )
            }
          />
          <ContrastProblems problems={problems} error={error} />
        </SettingsGroup>
        <AppearanceSaveBar
          busy={busy}
          dirty={dirty}
          blocked={blocked}
          onDiscard={discard}
          onSave={() => void submit()}
        />
      </div>
      <AppearancePreview appearance={candidate ?? saved} theme={theme} />
    </div>
  );
}
