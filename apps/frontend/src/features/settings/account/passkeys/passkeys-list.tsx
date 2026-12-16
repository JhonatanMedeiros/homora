import { KeyRound } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@homora/ui/item';
import { formatDateTime, t } from '@/i18n/index';
import type { usePasskeysForm } from './use-passkeys-form';
import { label } from './use-passkeys-form';

type Form = ReturnType<typeof usePasskeysForm>;

/** The passkeys registered for this account, each with the way to rename or remove it. */
export function PasskeysList({
  passkeys,
  reset,
}: {
  passkeys: NonNullable<Form['passkeys']>;
  reset: Form['reset'];
}) {
  return (
    <ItemGroup className="gap-3">
      {passkeys.map((passkey, index) => (
        <Item role="listitem" key={passkey.id} variant="outline" className="bg-card">
          <ItemMedia variant="icon">
            <KeyRound />
          </ItemMedia>
          <ItemContent>
            <ItemTitle className="font-label text-base">
              {label(passkey, index)}
              <Badge variant="secondary">
                {passkey.backedUp ? t('account.passkeySynced') : t('account.passkeyDeviceOnly')}
              </Badge>
            </ItemTitle>
            {passkey.createdAt && (
              <ItemDescription className="font-mono text-xs">
                {t('account.passkeyAdded', { date: formatDateTime(passkey.createdAt) })}
              </ItemDescription>
            )}
          </ItemContent>
          <ItemActions>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => reset({ name: 'rename', id: passkey.id })}
              aria-label={`${t('account.passkeyRename')}: ${label(passkey, index)}`}
            >
              {t('account.passkeyRename')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => reset({ name: 'remove', id: passkey.id })}
              aria-label={`${t('account.passkeyRemove')}: ${label(passkey, index)}`}
            >
              {t('account.passkeyRemove')}
            </Button>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
