import type { RefObject } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { pt } from '../i18n';

export function PrivacyDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg"
        onCloseAutoFocus={(event) => {
          if (returnFocusRef?.current) {
            event.preventDefault();
            returnFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{pt('pg.privacyTitle')}</DialogTitle>
          <DialogDescription>{pt('pg.privacyLocalOnly')}</DialogDescription>
        </DialogHeader>
        <ul className="m-0 flex list-disc flex-col gap-2.5 pl-5 text-sm text-foreground">
          <li>{pt('pg.privacyFictional')}</li>
          <li>{pt('pg.privacySharedDevice')}</li>
          <li>{pt('pg.privacyNoTransfer')}</li>
          <li>{pt('pg.limitSensitive')}</li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}
