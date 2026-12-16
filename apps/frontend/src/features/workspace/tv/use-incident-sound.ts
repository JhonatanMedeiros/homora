import { useRef, useState } from 'react';
import { chime, type ChimeKind } from './chime';
import type { TvIncidentSettings } from './profiles/index';

/** Sounds, off unless the profile turns them on, never closer together than the cooldown. */
export function useIncidentSound(settings: TvIncidentSettings) {
  const last = useRef(0);
  const [blocked, setBlocked] = useState(false);
  const { enabled, volume, cooldownSeconds } = settings.sound;
  const play = async (kind: ChimeKind) => setBlocked(!(await chime(kind, volume)));
  return {
    blocked: enabled && blocked,
    /** From a gesture, which is also what lets a browser play later. */
    unblock: () => void play('alert'),
    announce: (kind: ChimeKind) => {
      if (!enabled || Date.now() - last.current < cooldownSeconds * 1000) return;
      last.current = Date.now();
      void play(kind);
    },
  };
}
