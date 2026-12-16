import { useState } from 'react';
import { toast } from 'sonner';
import { Undo2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { proposals } from '@homora/contracts';
import { t } from '@/i18n/index';
import { api, apiErrorText } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';

/** Asks the server what Undo would do, only when a person shows interest, and fresh each time. */
function useRevertPreview(id: string) {
  const preview = useApiQuery(proposals.revertPreview, { params: { id } }, { enabled: false });
  const status = preview.isFetching ? null : (preview.data?.status ?? null);
  const text = preview.isFetching
    ? t('ledger.preview.checking')
    : preview.isError
      ? t('ledger.preview.error')
      : status && t(`ledger.preview.${status}`);
  return { status, text, check: () => void preview.refetch() };
}

/** Undo of one applied change, saying beforehand whether it can be done. */
export function LedgerUndo({
  id,
  name,
  onUndone,
}: {
  id: string;
  name: string;
  onUndone: () => void;
}) {
  const { status, text, check } = useRevertPreview(id);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function undo() {
    setBusy(true);
    try {
      await api.request(proposals.revert, { params: { id } });
      toast.success(t('agents.undone'));
      setOpen(false);
      onUndone();
    } catch (error) {
      toast.error(apiErrorText(error, t('agents.undoFailed')));
      check();
    }
    setBusy(false);
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 sm:min-h-8"
        aria-label={t('ledger.undoLabel', { name })}
        aria-describedby={text ? `undo-preview-${id}` : undefined}
        onMouseEnter={check}
        onFocus={check}
        onClick={() => {
          setOpen(true);
          check();
        }}
      >
        <Undo2 aria-hidden="true" data-icon="inline-start" />
        {t('proposal.undo')}
      </Button>
      {text && (
        <p
          id={`undo-preview-${id}`}
          role="status"
          className="basis-full text-xs text-muted-foreground"
        >
          {text}
        </p>
      )}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('ledger.undoTitle', { name })}</AlertDialogTitle>
            <AlertDialogDescription aria-live="polite">{text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <Button type="button" disabled={status !== 'clean' || busy} onClick={() => void undo()}>
              {busy && <Spinner />}
              {t('proposal.undo')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
