import { useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { FormError } from '@/components/form-error';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { AgentCheckRow } from './agent-check-row';
import type { PushSource } from './push-source-model';
import { useAgentChecks } from './use-agent-checks';

/** The checks one agent reports; a person adds each one as a monitor (ADR 0045). */
export function AgentChecksDialog({
  source,
  onOpenChange,
  onAccepted,
}: {
  source: PushSource | null;
  onOpenChange: (open: boolean) => void;
  onAccepted: () => void | Promise<void>;
}) {
  // Opened from state, not a trigger, so the dialog cannot return focus by itself.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog open={source !== null} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl"
        onOpenAutoFocus={() => {
          opener.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (!opener.current?.isConnected) return;
          event.preventDefault();
          opener.current.focus();
        }}
      >
        {source && <AgentChecksContent key={source.id} source={source} onAccepted={onAccepted} />}
      </DialogContent>
    </Dialog>
  );
}

function AgentChecksContent({
  source,
  onAccepted,
}: {
  source: PushSource;
  onAccepted: () => void | Promise<void>;
}) {
  const { checks, error, adding, accept } = useAgentChecks(source.id, onAccepted);
  const loading = checks === null && !error;
  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle className="break-words">
          {t('agentChecks.title', { name: source.name })}
        </DialogTitle>
        <DialogDescription>{t('agentChecks.description')}</DialogDescription>
      </DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 pb-6">
        <FormError>{error}</FormError>
        {loading && <SectionSkeleton label={t('common.loading')} />}
        {checks?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('agentChecks.empty')}</p>
        )}
        {checks && checks.length > 0 && (
          <ul className="flex flex-col divide-y rounded-lg border">
            {checks.map((check) => (
              <AgentCheckRow
                key={check.key}
                check={check}
                adding={adding === check.key}
                disabled={adding !== null || Boolean(source.revoked)}
                onAccept={() => void accept(check)}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
