import { useState } from 'react';
import type { MapPositions } from '@/features/topology/map-arrange';
import type { MapGroupBy } from '@/features/topology/host-map-toolbar';
import { findLast } from '@homora/utils';

const HISTORY = 30;
const key = (groupBy: MapGroupBy) => `homora-map-positions-${groupBy}`;

/** Saved positions come from storage, so anything that is not a map of finite points is ignored. */
function read(groupBy: MapGroupBy): MapPositions | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(groupBy)) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const entries = Object.entries(value).filter(
      (entry): entry is [string, { x: number; y: number }] =>
        Number.isFinite((entry[1] as { x?: unknown } | null)?.x) &&
        Number.isFinite((entry[1] as { y?: unknown } | null)?.y),
    );
    return entries.length > 0 ? Object.fromEntries(entries) : null;
  } catch {
    return null;
  }
}

function write(groupBy: MapGroupBy, positions: MapPositions | null) {
  try {
    if (positions) localStorage.setItem(key(groupBy), JSON.stringify(positions));
    else localStorage.removeItem(key(groupBy));
  } catch {
    // Applies to this page session only.
  }
}

type State = Record<MapGroupBy, MapPositions | null>;
type Step = { groupBy: MapGroupBy; positions: MapPositions | null };

/**
 * The user's arrangement of the map, one per grouping, saved in this browser. `preview` follows a
 * drag without saving; `commit` saves and can be undone while the map stays open.
 */
export function useHostMapArrangement(groupBy: MapGroupBy) {
  const [saved, setSaved] = useState<State>(() => ({ host: read('host'), group: read('group') }));
  const [draft, setDraft] = useState<MapPositions | null>(null);
  const [history, setHistory] = useState<Step[]>([]);

  const apply = (target: MapGroupBy, positions: MapPositions | null) => {
    write(target, positions);
    setSaved((current) => ({ ...current, [target]: positions }));
  };
  const commit = (positions: MapPositions | null) => {
    setDraft(null);
    setHistory((steps) => [...steps, { groupBy, positions: saved[groupBy] }].slice(-HISTORY));
    apply(groupBy, positions);
  };
  const last = findLast(history, (step) => step.groupBy === groupBy);
  const undo = () => {
    if (!last) return;
    setDraft(null);
    setHistory((steps) => steps.filter((step) => step !== last));
    apply(groupBy, last.positions);
  };

  return {
    positions: draft ?? saved[groupBy],
    arranged: saved[groupBy] !== null,
    canUndo: last !== undefined,
    preview: setDraft,
    commit,
    reset: () => commit(null),
    undo,
  };
}
