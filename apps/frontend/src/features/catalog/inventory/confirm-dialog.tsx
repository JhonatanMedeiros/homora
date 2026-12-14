import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n';

type Action = { mutate: () => void; isPending: boolean; error: Error | null; reset: () => void };

/** Asks before a change that cannot be taken back, showing what it affects. */
export function ConfirmDialog({
  trigger,
  triggerLabel,
  title,
  description,
  confirm,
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
  destructive?: boolean;
  disabled?: boolean;
  action: Action;
  /** Rendered only while open, so a preview is read when someone asks. */
  children?: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button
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
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={title} description={description}>
        {open ? (
          <div className="flex flex-col gap-4">
            {children?.(close)}
            {action.error ? <FormError>{action.error.message}</FormError> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                {t('inventory.cancel')}
              </Button>
              <Button
                type="button"
                variant={destructive ? 'destructive' : 'default'}
                disabled={disabled || action.isPending}
                onClick={() => action.mutate()}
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
