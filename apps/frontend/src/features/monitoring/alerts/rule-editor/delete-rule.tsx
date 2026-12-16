import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { alertRouting, type AlertRoutingRule } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@homora/ui/alert-dialog';
import { t } from '@/i18n/index';
import { api, ApiError } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';

function DeleteActions({ pending, onDelete }: { pending: boolean; onDelete: () => void }) {
  return (
    <AlertDialogFooter>
      <AlertDialogCancel disabled={pending}>{t('alertRules.cancel')}</AlertDialogCancel>
      <Button variant="destructive" disabled={pending} onClick={onDelete}>
        {pending && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
        {t('alertRules.delete')}
      </Button>
    </AlertDialogFooter>
  );
}

export function DeleteRule({ rule, disabled }: { rule: AlertRoutingRule; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const remove = useApiMutation(
    () => api.request(alertRouting.remove, { params: { id: rule.id }, body: { expected: rule } }),
    { invalidates: [alertRouting.list], onSuccess: () => setOpen(false) },
  );
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!remove.isPending) setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          ref={trigger}
          disabled={disabled}
          variant="outline"
          size="sm"
          aria-label={t('alertRules.deleteNamed', { priority: rule.priority })}
        >
          {t('alertRules.delete')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (trigger.current?.isConnected) trigger.current.focus();
          else document.querySelector<HTMLElement>('#alert-rule-add')?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t('alertRules.deleteTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('alertRules.deleteDescription')}</AlertDialogDescription>
        </AlertDialogHeader>
        {remove.isError && (
          <p role="alert">
            {t(
              remove.error instanceof ApiError && remove.error.code === 'alert-rule-conflict'
                ? 'alertRules.conflict'
                : 'alertRules.deleteError',
            )}
          </p>
        )}
        <DeleteActions pending={remove.isPending} onDelete={() => remove.mutate()} />
      </AlertDialogContent>
    </AlertDialog>
  );
}
