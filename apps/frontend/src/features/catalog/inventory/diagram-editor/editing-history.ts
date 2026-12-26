/**
 * A copy being edited against what the server holds: the steps taken, the way back through them and
 * the version the copy was read at. Used by drawings and by the floor plan.
 */
export type EditHistory<T> = {
  drawing: T;
  /** What the server holds; the same object as `drawing` when nothing is unsaved. */
  saved: T;
  version: number;
  past: T[];
  future: T[];
};
export type EditHistoryAction<T, Stored> =
  | { type: 'change'; change: (drawing: T) => T }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'saved'; sent: T; stored: Stored }
  | { type: 'load'; stored: Stored };

const STEPS = 100;

export function editingHistory<T, Stored extends { version: number }>(
  contentOf: (stored: Stored) => T,
) {
  const open = (stored: Stored): EditHistory<T> => {
    const drawing = contentOf(stored);
    return { drawing, saved: drawing, version: stored.version, past: [], future: [] };
  };
  const edit = (state: EditHistory<T>, action: EditHistoryAction<T, Stored>): EditHistory<T> => {
    if (action.type === 'load') return open(action.stored);
    if (action.type === 'saved') {
      const content = contentOf(action.stored);
      return {
        ...state,
        version: action.stored.version,
        saved: content,
        // Edits made while the request was on its way stay, still unsaved.
        drawing: state.drawing === action.sent ? content : state.drawing,
      };
    }
    if (action.type === 'change') {
      const drawing = action.change(state.drawing);
      if (drawing === state.drawing) return state;
      return { ...state, drawing, past: [...state.past, state.drawing].slice(-STEPS), future: [] };
    }
    const from = action.type === 'undo' ? state.past : state.future;
    const drawing = from.at(-1);
    if (drawing === undefined) return state;
    return action.type === 'undo'
      ? { ...state, drawing, past: from.slice(0, -1), future: [...state.future, state.drawing] }
      : { ...state, drawing, past: [...state.past, state.drawing], future: from.slice(0, -1) };
  };
  return { open, edit };
}
