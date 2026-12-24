import { Button } from '@homora/ui/button';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n';
import { useReturnFocus } from '../use-return-focus';
import { DeviceForm, type DeviceTarget } from './device-form';

/** A button that opens the form; it starts from what is stored each time it opens. */
export function DeviceDialog({
  trigger,
  variant = 'default',
  ...props
}: DeviceTarget & { trigger: string; variant?: 'default' | 'outline' }) {
  const [open, setOpen] = useState(false);
  const opener = useReturnFocus();
  const title = props.device ? t('netdev.edit') : t('netdev.add');
  return (
    <>
      <Button
        ref={opener.ref}
        type="button"
        size="sm"
        variant={variant}
        className="pointer-coarse:h-11"
        onClick={() => setOpen(true)}
      >
        {trigger}
      </Button>
      <ResponsiveDialog
        onCloseAutoFocus={opener.restore}
        open={open}
        onOpenChange={setOpen}
        title={title}
      >
        {open ? <DeviceForm {...props} onDone={() => setOpen(false)} /> : null}
      </ResponsiveDialog>
    </>
  );
}
