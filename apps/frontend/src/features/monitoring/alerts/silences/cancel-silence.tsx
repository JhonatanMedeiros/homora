import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { alertControls } from '@homora/contracts';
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
import { api } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';

export function CancelSilence({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useApiMutation(
    () => api.request(alertControls.cancelSilence, { params: { id } }),
    {
      invalidates: [alertControls.silences, alertControls.silenceHistory],
      onSuccess: () => setOpen(false),
    },
  );
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!cancel.isPending) setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button ref={trigger} variant="outline" size="sm">
          {t('alertCenter.silence.cancel')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (trigger.current?.isConnected) trigger.current.focus();
          else document.querySelector<HTMLElement>(`#silence-entry-${id}`)?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t('alertCenter.silence.cancelTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('alertCenter.silence.cancelDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {cancel.isError && <p role="alert">{t('alertCenter.silence.cancelError')}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={cancel.isPending}>
            {t('alertCenter.silence.keep')}
          </AlertDialogCancel>
          <Button variant="destructive" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            {cancel.isPending && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
            {t('alertCenter.silence.cancel')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
