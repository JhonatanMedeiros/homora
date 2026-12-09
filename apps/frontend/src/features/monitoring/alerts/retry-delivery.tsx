import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { alertDelivery } from '@homora/contracts';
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
import { t } from '@/i18n';
import { api } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';

export function RetryDelivery({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const retry = useApiMutation(() => api.request(alertDelivery.retry, { params: { id } }), {
    invalidates: [alertDelivery.list],
    onSuccess: () => setOpen(false),
  });
  return (
    <AlertDialog
      open={open}
      onOpenChange={(value) => {
        if (!retry.isPending) setOpen(value);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button ref={trigger} variant="outline" size="sm">
          {t('alertCenter.retryDelivery')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (trigger.current?.isConnected) trigger.current.focus();
          else document.querySelector<HTMLElement>('#alert-deliveries-title')?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t('alertCenter.retryDeliveryTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('alertCenter.retryDeliveryHint')}</AlertDialogDescription>
        </AlertDialogHeader>
        {retry.isError && <p role="alert">{t('alertCenter.retryDeliveryError')}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={retry.isPending}>{t('alertRules.cancel')}</AlertDialogCancel>
          <Button disabled={retry.isPending} onClick={() => retry.mutate()}>
            {retry.isPending && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
            {t('alertCenter.retryDelivery')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
