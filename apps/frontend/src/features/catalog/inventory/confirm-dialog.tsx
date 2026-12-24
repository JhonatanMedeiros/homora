import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { useState, type ReactNode } from 'react';
import { useReturnFocus } from './use-return-focus';
import { FormError } from '@/components/form-error';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n';

type Action = {
  /** Calls `done` once the change is stored, which closes the dialog. */
  mutate: (done: () => void) => void;
  isPending: boolean;
  error: Error | null;
  reset: () => void;
};

/** Asks before a change that cannot be taken back, showing what it affects. */
export function ConfirmDialog({
  trigger,
  triggerLabel,
  title,
  description,
  confirm,
  confirmLabel,
  destructive = false,
  disabled = false,
  action,
  children,
}: {
  trigger: string;
  triggerLabel?: string;
  title: string;
  description: string;
  confirm: string;
  /** Names the buttons for assistive technology where their visible text repeats on screen. */
  confirmLabel?: string;
  destructive?: boolean;
  disabled?: boolean;
  action: Action;
  /** Rendered only while open, so a preview is read when someone asks. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const opener = useReturnFocus();
  const close = () => setOpen(false);
  return (
    <>
      <Button
        ref={opener.ref}
        type="button"
        variant="outline"
        size="sm"
        aria-label={triggerLabel}
        onClick={() => {
          action.reset();
          setOpen(true);
        }}
      >
        {trigger}
      </Button>
      <ResponsiveDialog
        onCloseAutoFocus={opener.restore}
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
      >
        {open ? (
          <div className="flex flex-col gap-4">
            {children}
            {action.error ? <FormError>{action.error.message}</FormError> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                {t('inventory.cancel')}
              </Button>
              <Button
                type="button"
                variant={destructive ? 'destructive' : 'default'}
                aria-label={confirmLabel}
                disabled={disabled || action.isPending}
                onClick={() => action.mutate(close)}
              >
                {action.isPending ? <Spinner data-icon="inline-start" /> : null}
                {confirm}
              </Button>
            </div>
          </div>
        ) : null}
      </ResponsiveDialog>
    </>
  );
}
