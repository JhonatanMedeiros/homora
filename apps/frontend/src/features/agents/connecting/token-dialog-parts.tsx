import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';

/** The token, shown once, with a button that copies it. */
export function TokenCopyRow({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
      toast.error(t('agents.copyFailed'));
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 font-mono text-sm break-all">
          {token}
        </code>
        <Button type="button" variant="secondary" size="sm" onClick={() => void copy()}>
          {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
          {copied ? t('token.copied') : t('token.copy')}
        </Button>
      </div>
      {copyFailed && (
        <p role="status" className="text-sm text-destructive">
          {t('agents.copyFailed')}
        </p>
      )}
    </>
  );
}

/** Asks before closing a token the person has not confirmed saving. */
export function TokenCloseConfirm({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('token.closeTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('token.closeBody')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('token.back')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDone}>
            {t('token.closeAnyway')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
