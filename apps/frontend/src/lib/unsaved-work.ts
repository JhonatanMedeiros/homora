/**
 * Work a screen keeps in memory while it is not saved, so the shell can ask before it is left
 * behind. The screen keeps the copy outside its components: a navigation is undone after they have
 * already gone.
 */
export type UnsavedWork = {
  isDirty: () => boolean;
  discard: () => void;
  /** Asked, in the person's language, before the copy is dropped. */
  warning: () => string;
};

const held = new Set<UnsavedWork>();

/** Registered once, when the module that keeps the copy is loaded. */
export function holdUnsavedWork(work: UnsavedWork) {
  held.add(work);
}

export const unsavedWork = () => [...held].find((work) => work.isDirty()) ?? null;

export function discardUnsavedWork() {
  for (const work of held) work.discard();
}
