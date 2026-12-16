import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n/index';
import { TwoFactorRecoveryCodes } from './two-factor-recovery-codes';
import { TwoFactorPasswordStep, TwoFactorSetupStep } from './two-factor-steps';
import { useTwoFactorForm } from './use-two-factor-form';

/**
 * Optional two-step verification with an authenticator app. Turning it on, off or regenerating
 * the recovery codes asks for the password again; the QR code and the codes appear only here.
 */
export function TwoFactorForm({
  enabled,
  onChanged,
  onLockedChange,
  embedded = false,
  startEnabling = false,
}: {
  enabled: boolean;
  /** The state changed; other devices were signed out by the server. */
  onChanged: (enabled: boolean) => void;
  /** True while the QR code or the recovery codes are shown, which appear only once. */
  onLockedChange?: (locked: boolean) => void;
  /** Inside a dialog that already shows the title. */
  embedded?: boolean;
  /** Opens straight at the password step to turn it on, for a button that already said so. */
  startEnabling?: boolean;
}) {
  const {
    stage,
    password,
    setPassword,
    code,
    setCode,
    error,
    busy,
    reset,
    submitPassword,
    submitCode,
  } = useTwoFactorForm({ enabled, startEnabling, onChanged, onLockedChange });

  return (
    <section
      aria-labelledby={embedded ? undefined : 'account-two-factor'}
      className="flex flex-col gap-4"
    >
      {!embedded && (
        <SectionTitle
          id="account-two-factor"
          actions={
            <Badge variant={enabled ? 'default' : 'secondary'}>
              {enabled ? t('account.twoFactorOn') : t('account.twoFactorOff')}
            </Badge>
          }
        >
          {t('account.twoFactor')}
        </SectionTitle>
      )}
      <div className="flex max-w-md flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t('account.twoFactorDescription')}</p>

        {stage.name === 'idle' && (
          <div className="flex flex-wrap gap-2">
            {enabled ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => reset({ name: 'password', action: 'regenerate' })}
                >
                  {t('account.recoveryRegenerate')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => reset({ name: 'password', action: 'disable' })}
                >
                  {t('account.twoFactorDisable')}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => reset({ name: 'password', action: 'enable' })}
              >
                {t('account.twoFactorEnable')}
              </Button>
            )}
          </div>
        )}

        {stage.name === 'password' && (
          <TwoFactorPasswordStep
            stage={stage}
            password={password}
            error={error}
            busy={busy}
            onPassword={setPassword}
            onCancel={() => reset()}
            onSubmit={submitPassword}
          />
        )}

        {stage.name === 'setup' && (
          <TwoFactorSetupStep
            stage={stage}
            code={code}
            error={error}
            busy={busy}
            onCode={setCode}
            onCancel={() => reset()}
            onSubmit={submitCode}
          />
        )}

        {stage.name === 'codes' && (
          <TwoFactorRecoveryCodes codes={stage.codes} onDone={() => reset()} />
        )}

        {enabled && stage.name === 'idle' && (
          <p className="text-sm text-muted-foreground">{t('account.twoFactorLost')}</p>
        )}
      </div>
    </section>
  );
}
