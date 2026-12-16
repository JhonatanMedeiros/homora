import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Field, FieldLabel } from '@homora/ui/field';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';
import { ConnectGuide } from './connect-guide';
import { SHEET_CLASS } from '../sheet-class';
import { TokenCloseConfirm, TokenCopyRow } from './token-dialog-parts';

type Props = {
  token: string;
  agentName: string;
  onDone: () => void;
};

/** Step 2: the token is shown once, next to the setup guide that already includes it. */
export function TokenDialog({ token, agentName, onDone }: Props) {
  const [saved, setSaved] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => {
          if (open) return;
          if (saved) onDone();
          else setConfirmClose(true);
        }}
      >
        <DialogContent className={cn(SHEET_CLASS, 'sm:max-w-2xl')}>
          <DialogHeader>
            <DialogTitle>{t('token.dialogTitle', { name: agentName })}</DialogTitle>
            <DialogDescription>{t('token.once')}</DialogDescription>
          </DialogHeader>
          <TokenCopyRow token={token} />
          <ConnectGuide token={token} />
          <Field orientation="horizontal">
            <Checkbox
              id="token-saved"
              checked={saved}
              onCheckedChange={(checked) => setSaved(checked === true)}
            />
            <FieldLabel htmlFor="token-saved">{t('token.saved')}</FieldLabel>
          </Field>
          <DialogFooter>
            <Button type="button" disabled={!saved} onClick={onDone}>
              {t('token.finish')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <TokenCloseConfirm open={confirmClose} onOpenChange={setConfirmClose} onDone={onDone} />
    </>
  );
}
