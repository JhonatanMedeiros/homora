/** One tool's unsaved fields, kept in memory for the signed-in page only. */
import { discardUnsavedWork } from '@/lib/unsaved-work';

export type ToolDraft = {
  toolId: string;
  revision: number;
  savedRevision: number;
  fields: Readonly<Record<string, string>>;
};

let draft: ToolDraft | null = null;
let shellGeneration = 0;
const urls = new Set<string>();
const stops = new Set<() => void>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeToolSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function currentToolDraft(): ToolDraft | null {
  return draft;
}

export function toolDraft(toolId: string): ToolDraft | null {
  return draft?.toolId === toolId ? draft : null;
}

/** True when the latest edit has not been copied or downloaded. An untouched example is false. */
export function isToolDirty(): boolean {
  return draft !== null && draft.revision > 0 && draft.revision !== draft.savedRevision;
}

/** Records a user edit. The revision moves on even when the text later matches an example. */
export function replaceToolFields(toolId: string, fields: Record<string, string>) {
  const same = draft?.toolId === toolId ? draft : null;
  draft = {
    toolId,
    revision: (same?.revision ?? 0) + 1,
    savedRevision: same?.savedRevision ?? -1,
    fields,
  };
  emit();
}

/** Marks the current revision as taken out by the user. A newer edit stays unsaved. */
export function acknowledgeToolResult(revision = draft?.revision) {
  if (!draft || revision === undefined || draft.revision !== revision || draft.revision === 0)
    return;
  draft = { ...draft, savedRevision: draft.revision };
  emit();
}

export function trackObjectUrl(url: string) {
  urls.add(url);
  window.setTimeout(() => {
    if (!urls.delete(url)) return;
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** A worker or file read to stop when the session is discarded. */
export function trackToolStop(stop: () => void): () => void {
  stops.add(stop);
  return () => stops.delete(stop);
}

/** Drops every field, revokes object URLs and stops workers. Safe to call more than once. */
export function discardToolSession() {
  for (const stop of stops) stop();
  stops.clear();
  for (const url of urls) URL.revokeObjectURL(url);
  urls.clear();
  draft = null;
  emit();
}

/**
 * Strict Mode remounts the shell immediately. Only a real departure (logout or expiry) still owns
 * the generation when the microtask runs.
 */
export function noteShellMounted(): () => void {
  const generation = ++shellGeneration;
  return () => {
    queueMicrotask(() => {
      if (shellGeneration !== generation) return;
      discardToolSession();
      discardUnsavedWork();
    });
  };
}
