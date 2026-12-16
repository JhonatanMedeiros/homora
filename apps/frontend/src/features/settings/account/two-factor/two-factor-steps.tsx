import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { QrCode } from '@/components/qr-code';
import { t } from '@/i18n/index';
import type { FormEvent } from 'react';
import type { Stage } from './use-two-factor-form';

type Action = 'enable' | 'disable' | 'regenerate';

const secretOf = (uri: string) => new URL(uri).searchParams.get('secret') ?? '';

const submitLabel = (action: Action) =>
  action === 'enable'
    ? t('account.twoFactorContinue')
    : action === 'disable'
      ? t('account.twoFactorDisable')
      : t('account.recoveryRegenerate');

type StepProps = {
  password: string;
  code: string;
  error: string;
  busy: boolean;
  onPassword: (value: string) => void;
  onCode: (value: string) => void;
  onCancel: () => void;
};

/** Asks for the password again before turning two-step on, off or regenerating the codes. */
export function TwoFactorPasswordStep({
  stage,
  password,
  error,
  busy,
  onPassword,
  onCancel,
  onSubmit,
}: Pick<StepProps, 'password' | 'error' | 'busy' | 'onPassword' | 'onCancel'> & {
  stage: Extract<Stage, { name: 'password' }>;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="two-factor-password">{t('account.currentPassword')}</FieldLabel>
          <PasswordInput
            id="two-factor-password"
            required
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(event) => onPassword(event.target.value)}
          />
          <FieldDescription>
            {stage.action === 'regenerate'
              ? t('account.recoveryRegenerateHint')
              : t('account.twoFactorSignOutNote')}
          </FieldDescription>
        </Field>
        <FormError>{error}</FormError>
        <div className="flex gap-2">
          <Button
            type="submit"
            variant={stage.action === 'disable' ? 'destructive' : 'default'}
            disabled={busy}
          >
            {busy && <Spinner data-icon="inline-start" />}
            {submitLabel(stage.action)}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t('account.twoFactorCancel')}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

/** Shows the QR code and asks for the first code from the authenticator app. */
export function TwoFactorSetupStep({
  stage,
  code,
  error,
  busy,
  onCode,
  onCancel,
  onSubmit,
}: Pick<StepProps, 'code' | 'error' | 'busy' | 'onCode' | 'onCancel'> & {
  stage: Extract<Stage, { name: 'setup' }>;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <p className="text-sm">{t('account.twoFactorScan')}</p>
        <QrCode value={stage.uri} label={t('account.twoFactorQrLabel')} />
        <Field>
          <FieldLabel htmlFor="two-factor-key">{t('account.twoFactorKey')}</FieldLabel>
          <Input
            id="two-factor-key"
            readOnly
            className="font-mono"
            value={secretOf(stage.uri)}
            onFocus={(event) => event.target.select()}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="two-factor-setup-code">{t('account.twoFactorCode')}</FieldLabel>
          <Input
            id="two-factor-setup-code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={8}
            value={code}
            onChange={(event) => onCode(event.target.value)}
          />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy && <Spinner data-icon="inline-start" />}
            {t('account.twoFactorConfirm')}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t('account.twoFactorCancel')}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
