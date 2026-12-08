import type { Heartbeat, HeartbeatInput } from '@homora/contracts';
import { Dialog, DialogContent } from '@homora/ui/dialog';
import { HeartbeatForm } from './heartbeat-form';

export function HeartbeatDialog({
  open,
  draft,
  onClose,
  onCloseAutoFocus,
  onSave,
}: {
  open: boolean;
  draft: Heartbeat | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  onSave: (id: number | null, input: HeartbeatInput) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto sm:max-w-xl"
      >
        {open && (
          <HeartbeatForm key={draft?.id ?? 'new'} draft={draft} onClose={onClose} onSave={onSave} />
        )}
      </DialogContent>
    </Dialog>
  );
}
