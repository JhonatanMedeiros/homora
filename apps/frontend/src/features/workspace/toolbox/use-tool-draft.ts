import { useCallback, useSyncExternalStore } from 'react';
import { t } from '@/i18n';
import {
  discardToolSession,
  isToolDirty,
  replaceToolFields,
  subscribeToolSession,
  toolDraft,
} from './tool-session';

/** Asks before throwing away an edit. Cancel leaves the draft where it is. */
export function confirmDiscardWork(): boolean {
  if (!isToolDirty()) return true;
  if (!window.confirm(t('tools.discardWarning'))) return false;
  discardToolSession();
  return true;
}

/**
 * The fields on screen. An example stays out of the session until the person changes it, so leaving
 * an untouched example does not warn.
 */
export function useToolDraft(toolId: string, example: Record<string, string>) {
  const stored = useSyncExternalStore(
    subscribeToolSession,
    () => toolDraft(toolId),
    () => null,
  );
  const fields = stored?.fields ?? example;
  const update = useCallback(
    (patch: Record<string, string>) => {
      const current = toolDraft(toolId)?.fields ?? example;
      replaceToolFields(toolId, { ...current, ...patch });
    },
    [example, toolId],
  );
  const clear = useCallback(() => {
    if (!confirmDiscardWork()) return false;
    discardToolSession();
    return true;
  }, []);
  return { fields, clear, update, revision: stored?.revision ?? 0 };
}
