import type { ReactNode } from 'react';
import { t } from '@/i18n/index';
import { ConfirmAction } from './oidc-confirm-action';
import type { OidcAccount, OidcActions } from '../use-oidc';

export type OidcConfirmation = 'disable' | 'enable' | 'remove' | 'discard';

/** The actions that ask for the password again, and the form each one shows when chosen. */
export function useOidcConfirmations(
  oidc: OidcActions,
  account: OidcAccount,
  onChanged: (() => void) | undefined,
  close: () => void,
): (name: OidcConfirmation) => ReactNode {
  const actions: Record<
    OidcConfirmation,
    { description: string; label: string; destructive?: boolean; run: OidcActions['remove'] }
  > = {
    disable: {
      description: t('account.oidcDisableHint'),
      label: t('account.oidcDisable'),
      run: (password) => oidc.setPreferences({ password, disabled: true }),
    },
    enable: {
      description: t('account.oidcEnableHint'),
      label: t('account.oidcEnable'),
      run: (password) => oidc.setPreferences({ password, disabled: false }),
    },
    remove: {
      description: t(
        account.environment ? 'account.oidcRemoveHintEnvironment' : 'account.oidcRemoveHint',
      ),
      label: t('account.oidcRemove'),
      destructive: true,
      run: async (password) => {
        const result = await oidc.remove(password);
        if (result === true) onChanged?.();
        return result;
      },
    },
    discard: {
      description: t('account.oidcDiscardHint'),
      label: t('account.oidcDiscard'),
      destructive: true,
      run: oidc.discardDraft,
    },
  };
  return (name: OidcConfirmation) => (
    <ConfirmAction
      key={name}
      description={actions[name].description}
      label={actions[name].label}
      destructive={actions[name].destructive}
      onConfirm={actions[name].run}
      onClose={close}
    />
  );
}
