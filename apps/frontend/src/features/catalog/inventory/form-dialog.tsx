import { Button } from '@homora/ui/button';
import { useState, type ReactNode } from 'react';
import { useReturnFocus } from './use-return-focus';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n';
import { FormFooter } from './form-footer';
import { RecordFields, type FieldSpec, type FieldValues } from './record-fields';
import { useInventoryAction } from './use-inventory';

type Props = {
  trigger: string;
  title: string;
  description?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'sm' | 'default';
  /** Names the trigger when several on screen read the same. */
  triggerLabel?: string;
  fields: readonly FieldSpec[];
  initial: FieldValues;
  submitLabel?: string;
  success?: string;
  submit: (values: FieldValues) => Promise<unknown>;
  children?: ReactNode;
};

function DialogForm({ onDone, ...props }: Props & { onDone: () => void }) {
  const [values, setValues] = useState(props.initial);
  const save = useInventoryAction(props.submit, { success: props.success, onSuccess: onDone });
  const missing = props.fields.some(
    (field) => field.required && !(values[field.name] ?? '').trim(),
  );
  return (
    <form
      aria-label={props.title}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(values);
      }}
    >
      <RecordFields
        fields={props.fields}
        values={values}
        onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
      />
      {props.children}
      <FormFooter
        error={save.error}
        pending={save.isPending}
        disabled={missing}
        label={props.submitLabel ?? t('inventory.save')}
        onCancel={onDone}
      />
    </form>
  );
}

type ModalProps = Omit<Props, 'trigger' | 'variant' | 'size' | 'triggerLabel'> & {
  open: boolean;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

/** The same short form for whoever opens it from somewhere other than its own button. */
export function FormModal({ open, onClose, onCloseAutoFocus, ...props }: ModalProps) {
  return (
    <ResponsiveDialog
      onCloseAutoFocus={onCloseAutoFocus}
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={props.title}
      description={props.description}
    >
      {open ? <DialogForm {...props} trigger="" onDone={onClose} /> : null}
    </ResponsiveDialog>
  );
}

/** A button that opens a short form; the form starts from `initial` each time it opens. */
export function FormDialog({ trigger, variant, size, triggerLabel, ...props }: Props) {
  const [open, setOpen] = useState(false);
  const opener = useReturnFocus();
  return (
    <>
      <Button
        ref={opener.ref}
        type="button"
        variant={variant ?? 'outline'}
        size={size ?? 'sm'}
        aria-label={triggerLabel}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </Button>
      <FormModal
        {...props}
        open={open}
        onClose={() => setOpen(false)}
        onCloseAutoFocus={opener.restore}
      />
    </>
  );
}
