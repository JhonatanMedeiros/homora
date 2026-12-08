import { toast } from 'sonner';
import type { ProbeInput } from '@homora/shared';
import { Dialog, DialogContent } from '@homora/ui/dialog';
import { t } from '@/i18n';
import { ProbeForm } from './probe-form';
import type { ProbeDraft } from './probe-model';

export function ProbeDialog({
  draft,
  onOpenChange,
  onSave,
}: {
  /** Null keeps the dialog closed. */
  draft: ProbeDraft | null;
  onOpenChange: (open: boolean) => void;
  onSave: (id: number | null, input: ProbeInput, isPublic: boolean) => Promise<void>;
}) {
  return (
    <Dialog open={draft !== null} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl max-sm:top-auto max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none">
        {/* Remounted per draft so each opening starts from its own values. */}
        {draft && (
          <ProbeForm
            key={draft.id ?? `new-${draft.address}`}
            draft={draft}
            onCancel={() => onOpenChange(false)}
            onSave={async (...args) => {
              await onSave(...args);
              toast.success(t('probes.saved'));
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
