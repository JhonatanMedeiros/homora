import { LoaderCircle } from 'lucide-react';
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
import { t } from '@/i18n/index';
import type { SilenceInput } from './use-silence-form';

function SilenceSummary({ summary, reason }: { summary: string[]; reason: string }) {
  return (
    <>
      <p>
        {t(
          summary.length > 0
            ? 'alertCenter.silence.confirmScoped'
            : 'alertCenter.silence.confirmAll',
        )}
      </p>
      {summary.length > 0 && (
        <ul className="flex flex-col gap-1">
          {summary.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <p>{reason}</p>
    </>
  );
}

export function ConfirmSilence({
  input,
  summary,
  pending,
  error,
  onClose,
  onConfirm,
  onRestoreFocus,
}: {
  input: SilenceInput | null;
  summary: string[];
  pending: boolean;
  error: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onRestoreFocus: (event: Event) => void;
}) {
  return (
    <AlertDialog
      open={input !== null}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <AlertDialogContent onCloseAutoFocus={onRestoreFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('alertCenter.silence.confirmTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('alertCenter.silence.confirmDescription', {
              minutes: (input?.durationMs ?? 0) / 60_000,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <SilenceSummary summary={summary} reason={input?.reason ?? ''} />
        {error && <p role="alert">{t('alertCenter.silence.saveError')}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t('common.cancel')}</AlertDialogCancel>
          <Button disabled={pending} onClick={onConfirm}>
            {pending && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
            {t('alertCenter.silence.create')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
