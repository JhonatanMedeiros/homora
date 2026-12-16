import { useState } from 'react';
import { Check, Undo2 } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';
import { inbox, proposals } from '@homora/contracts';
import { api, apiErrorText } from '@/lib/api-client';
import { managedTitle } from '@/features/agents/identities/index';

type AutoApprovedItem = {
  id: number;
  serviceName: string;
  reason: string | null;
  proposalId: string | null;
  readAt: number | null;
  confirmedAt: number;
};

/** Reverts the applied proposal, then marks the entry read; a refusal keeps the server's reason. */
function useUndo(item: { id: number; proposalId: string | null }, onDone: () => void) {
  const [state, setState] = useState<'idle' | 'undoing' | 'undone'>('idle');
  const [error, setError] = useState<string | null>(null);
  async function undo() {
    if (!item.proposalId) return;
    setState('undoing');
    setError(null);
    try {
      await api.request(proposals.revert, { params: { id: item.proposalId } });
    } catch (failure) {
      setState('idle');
      setError(apiErrorText(failure, t('bell.actionError')));
      return;
    }
    setState('undone');
    await api.request(inbox.read, { params: { id: item.id } }).catch(() => null);
    onDone();
  }
  return { state, error, undo };
}

/**
 * An agent proposal applied by the auto-approval policy (ADR 0048). Undo reverts it at once, as
 * the signed-in person; if it was changed again since, the server refuses and says why.
 */
export function AutoApprovalRow({
  item,
  when,
  busy,
  onDone,
  onRead,
}: {
  item: AutoApprovedItem;
  when: string;
  busy: boolean;
  onDone: () => void;
  onRead: () => void;
}) {
  const { state, error, undo } = useUndo(item, onDone);
  const unread = item.readAt === null;
  return (
    <li
      className={cn(
        'flex flex-col gap-1 rounded-lg px-2.5 py-2 text-sm',
        unread && 'bg-primary/10',
      )}
    >
      <RowHeading agent={item.serviceName} unread={unread} when={when} at={item.confirmedAt} />
      <span className="text-muted-foreground">
        {t('bell.autoApprovedNote', { change: t(managedTitle(item.reason ?? undefined)) })}
      </span>
      {error && (
        <span role="alert" className="text-destructive">
          {error}
        </span>
      )}
      {state === 'undone' ? (
        <span role="status">{t('bell.undone')}</span>
      ) : (
        <RowActions
          agent={item.serviceName}
          canUndo={item.proposalId !== null}
          unread={unread}
          busy={busy}
          undoing={state === 'undoing'}
          onUndo={() => void undo()}
          onRead={onRead}
        />
      )}
    </li>
  );
}

function UndoButton({
  agent,
  disabled,
  pending,
  onUndo,
}: {
  agent: string;
  disabled: boolean;
  pending: boolean;
  onUndo: () => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled}
      aria-label={t('bell.undoLabel', { agent })}
      onClick={onUndo}
    >
      {pending ? <Spinner /> : <Undo2 aria-hidden="true" />}
      {t('bell.undo')}
    </Button>
  );
}

function RowHeading({
  agent,
  unread,
  when,
  at,
}: {
  agent: string;
  unread: boolean;
  when: string;
  at: number;
}) {
  return (
    <span className="flex items-baseline justify-between gap-2">
      <span className={cn('min-w-0 break-words', unread ? 'font-semibold' : 'font-normal')}>
        {unread && <span className="sr-only">{t('bell.unread')}: </span>}
        {t('bell.autoApproved', { agent })}
      </span>
      <time
        dateTime={new Date(at).toISOString()}
        className="shrink-0 font-mono text-xs text-muted-foreground"
      >
        {when}
      </time>
    </span>
  );
}

function RowActions({
  agent,
  canUndo,
  unread,
  busy,
  undoing,
  onUndo,
  onRead,
}: {
  agent: string;
  canUndo: boolean;
  unread: boolean;
  busy: boolean;
  undoing: boolean;
  onUndo: () => void;
  onRead: () => void;
}) {
  return (
    <span className="flex flex-wrap gap-2">
      {canUndo && (
        <UndoButton agent={agent} disabled={busy || undoing} pending={undoing} onUndo={onUndo} />
      )}
      {unread && (
        <Button variant="ghost" size="sm" disabled={busy} onClick={onRead}>
          <Check aria-hidden="true" />
          {t('bell.read')}
        </Button>
      )}
    </span>
  );
}
