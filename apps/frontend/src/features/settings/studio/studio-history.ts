/** Undo and redo over whole drafts, within one editing session. */
export type History<T> = {
  past: T[];
  present: T;
  future: T[];
  /** What the last step edited; a run of edits to it (typing, dragging) stays one step. */
  tag: string | null;
};

const LIMIT = 100;

export const startHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  tag: null,
});

export function record<T>(history: History<T>, next: T, tag: string | null = null): History<T> {
  if (JSON.stringify(next) === JSON.stringify(history.present)) return history;
  const merge = tag !== null && tag === history.tag && history.past.length > 0;
  return {
    past: merge ? history.past : [...history.past, history.present].slice(-LIMIT),
    present: next,
    future: [],
    tag,
  };
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    tag: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future, tag: null };
}
