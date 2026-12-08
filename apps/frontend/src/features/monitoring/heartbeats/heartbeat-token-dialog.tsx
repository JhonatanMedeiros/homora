import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { toast } from 'sonner';
import { t } from '@/i18n';

export function HeartbeatTokenDialog({
  token,
  id,
  onClose,
  onCloseAutoFocus,
}: {
  token: string | null;
  id: number | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(token ?? '');
      toast.success(t('heartbeat.tokenCopied'));
    } catch {
      toast.error(t('heartbeat.tokenCopyFailed'));
    }
  }
  const example = `curl -X POST '${window.location.origin}/api/heartbeats/${id}/events' \\\n  -H 'Authorization: Bearer ${token}' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"type":"signal","eventId":"unique-event-id"}'`;
  return (
    <Dialog open={token !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('heartbeat.tokenTitle')}</DialogTitle>
          <DialogDescription>{t('heartbeat.tokenHint')}</DialogDescription>
        </DialogHeader>
        <code className="break-all rounded-md border p-3">{token}</code>
        <Button variant="outline" onClick={() => void copy()}>
          {t('heartbeat.tokenCopy')}
        </Button>
        <div>
          <p className="font-medium">{t('heartbeat.requestExample')}</p>
          <pre className="mt-2 overflow-x-auto rounded-md border p-3 text-sm">
            <code>{example}</code>
          </pre>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>{t('heartbeat.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
