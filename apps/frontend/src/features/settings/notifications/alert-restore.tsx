import { useRef, useState } from 'react';
import { LoaderCircle, ShieldAlert } from 'lucide-react';
import { alertControls, type ResponseOf } from '@homora/contracts';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { SectionSkeleton } from '@/components/skeletons';
import { formatDateTime, t } from '@/i18n/index';
import { api } from '@/lib/api-client';
import { useApiMutation, useApiQuery } from '@/lib/server-state';

type Choice = 'resume' | 'discard';
type Pause = NonNullable<ResponseOf<typeof alertControls.restore>>;

function RestoreNotice({
  pause,
  error,
  choose,
}: {
  pause: Pause;
  error: boolean;
  choose: (choice: Choice, trigger: HTMLButtonElement) => void;
}) {
  return (
    <Alert>
      <ShieldAlert aria-hidden="true" />
      <AlertTitle>{t('alertRestore.title')}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>{t('alertRestore.pausedAt', { date: formatDateTime(pause.pausedAt) })}</p>
        <p>
          {pause.snapshotAt === null
            ? t('alertRestore.snapshotUnknown')
            : t('alertRestore.snapshotAt', { date: formatDateTime(pause.snapshotAt) })}
        </p>
        <p>
          {t('alertRestore.counts', {
            deliveries: pause.pendingDeliveries,
            followUps: pause.pendingFollowUps,
            capacity: pause.pendingCapacity,
          })}
        </p>
        <p>{t('alertRestore.risk')}</p>
        {error && <p role="alert">{t('alertRestore.error')}</p>}
      </AlertDescription>
      <div className="col-start-2 mt-3 flex flex-wrap gap-2">
        <Button variant="outline" onClick={(event) => choose('resume', event.currentTarget)}>
          {t('alertRestore.resume')}
        </Button>
        <Button variant="outline" onClick={(event) => choose('discard', event.currentTarget)}>
          {t('alertRestore.discard')}
        </Button>
      </div>
    </Alert>
  );
}

function RestoreConfirmation({
  choice,
  pending,
  error,
  close,
  confirm,
  restoreFocus,
}: {
  choice: Choice | null;
  pending: boolean;
  error: boolean;
  close: () => void;
  confirm: () => void;
  restoreFocus: (event: Event) => void;
}) {
  return (
    <AlertDialog
      open={choice !== null}
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <AlertDialogContent onCloseAutoFocus={restoreFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(choice === 'discard' ? 'alertRestore.confirmDiscard' : 'alertRestore.confirmResume')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(choice === 'discard' ? 'alertRestore.discardDetails' : 'alertRestore.resumeDetails')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert">{t('alertRestore.error')}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t('alertRestore.cancel')}</AlertDialogCancel>
          <Button
            variant={choice === 'discard' ? 'destructive' : 'default'}
            disabled={pending}
            onClick={confirm}
          >
            {pending && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
            {t(choice === 'discard' ? 'alertRestore.discard' : 'alertRestore.resume')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function AlertRestore() {
  const [choice, setChoice] = useState<Choice | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const pause = useApiQuery(alertControls.restore);
  const resolve = useApiMutation(
    (value: Choice) => api.request(alertControls.resolveRestore, { body: { choice: value } }),
    { invalidates: [alertControls.restore] },
  );
  if (pause.isPending) return <SectionSkeleton label={t('alertRestore.loading')} />;
  if (pause.isError)
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {t('alertRestore.readError')}{' '}
          <Button variant="outline" onClick={() => void pause.refetch()}>
            {t('alertRestore.retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (!pause.data) return null;
  return (
    <>
      <RestoreNotice
        pause={pause.data}
        error={resolve.isError}
        choose={(value, button) => {
          trigger.current = button;
          setChoice(value);
        }}
      />
      <RestoreConfirmation
        choice={choice}
        pending={resolve.isPending}
        error={resolve.isError}
        close={() => setChoice(null)}
        restoreFocus={(event) => {
          event.preventDefault();
          if (trigger.current?.isConnected) trigger.current.focus();
          else document.querySelector<HTMLElement>('#notifications-title')?.focus();
        }}
        confirm={() => {
          if (choice) resolve.mutate(choice, { onSuccess: () => setChoice(null) });
        }}
      />
    </>
  );
}
