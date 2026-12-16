import { Label } from '@homora/ui/label';
import { CUSTOM_CSS_MAX_BYTES } from '@homora/shared';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Switch } from '@homora/ui/switch';
import { Textarea } from '@homora/ui/textarea';
import { FormError } from '@/components/form-error';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { t, type MessageKey } from '@/i18n/index';
import { CustomCssActions } from './custom-css-actions';
import { useCustomCssEditor } from './use-custom-css-editor';

/** The instance stylesheet: on/off, the text, and the rules it has to follow. */
export function CustomCssSettings() {
  const {
    saved,
    enabled,
    failed,
    safe,
    saveCss,
    setEnabled,
    phone,
    draft,
    setDraft,
    busy,
    error,
    setError,
    problem,
    dirty,
    size,
    status,
    run,
  } = useCustomCssEditor();
  return (
    <SettingsGroup id="ui-css" title={t('css.title')}>
      <div className="flex flex-col gap-2 p-4 text-sm text-muted-foreground">
        <p>{t('css.intro')}</p>
        <p className="font-mono text-xs">{t('css.hooks')}</p>
      </div>
      {failed && (
        <div className="p-4">
          <Alert variant="destructive">
            <AlertDescription>{t('css.loadFailed')}</AlertDescription>
          </Alert>
        </div>
      )}
      <SettingRow
        htmlFor="css-enabled"
        label={t('css.enable')}
        description={safe ? t('css.safe.title') : t('css.enableHint')}
      >
        <Switch
          id="css-enabled"
          checked={enabled}
          disabled={busy !== null || (!enabled && saved.trim() === '')}
          onCheckedChange={(next) =>
            void run('switch', () => setEnabled(next), next ? undefined : t('css.turnedOff'))
          }
        />
      </SettingRow>
      <div className="flex flex-col gap-2 p-4">
        {phone && <p className="text-sm text-muted-foreground">{t('css.phone')}</p>}
        <Label htmlFor="css-text" className="text-sm font-medium">
          {t('css.editor')}
        </Label>
        <Textarea
          id="css-text"
          className="min-h-40 font-mono text-sm"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder={t('css.placeholder')}
          value={draft}
          readOnly={phone}
          aria-invalid={problem ? true : undefined}
          aria-describedby="css-text-problem css-text-counter"
          onChange={(event) => {
            setError('');
            setDraft(event.target.value);
          }}
        />
        <p id="css-text-counter" className="font-mono text-xs text-muted-foreground">
          {t('css.counter', { bytes: size, max: CUSTOM_CSS_MAX_BYTES })}
        </p>
        <FormError id="css-text-problem">
          {problem ? t(`css.problem.${problem}` as MessageKey) : ''}
        </FormError>
        <FormError>{error}</FormError>
      </div>
      {!phone && (
        <CustomCssActions
          status={status}
          busy={busy}
          enabled={enabled}
          canSave={dirty && problem === null}
          onReset={() => void run('reset', () => setEnabled(false), t('css.turnedOff'))}
          onSave={() => void run('save', () => saveCss(draft), t('css.saved'))}
        />
      )}
    </SettingsGroup>
  );
}
